from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, parsers
from django.utils import timezone
import threading
from .qr_service import generate_qr_code
from .email_service import send_approval_email
from .models import Application
from rest_framework.permissions import AllowAny
from rest_framework.authentication import TokenAuthentication # or just use empty list
from .serializers import (
    ApplicationSerializer,
    ApplicationCreateSerializer,
    DocumentUploadSerializer,
    StatusUpdateSerializer,
)
import random

@method_decorator(csrf_exempt, name='dispatch')
class PreRegisterView(APIView):
    """POST /api/preregister/ — Create new application"""
    permission_classes = [AllowAny]
    authentication_classes = []
    def post(self, request):
        serializer = ApplicationCreateSerializer(data=request.data)
        if serializer.is_valid():
            app = serializer.save(
                risk_score=random.randint(1, 30)  # low risk by default
            )
            return Response({
                "id": "mosip.prereg.create",
                "version": "1.0",
                "responsetime": timezone.now().isoformat(),
                "response": {
                    "preRegistrationId": app.prid,
                    "status": app.status,
                    "createdDateTime": app.created_at.isoformat(),
                    "createdBy": app.email,
                },
                "errors": None,
            }, status=status.HTTP_201_CREATED)
        return Response({
            "errors": serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)


@method_decorator(csrf_exempt, name='dispatch')
class DocumentUploadView(APIView):
    """POST /api/documents/<prid>/ — Upload documents for an application"""
    permission_classes = [AllowAny]
    authentication_classes = []
    parser_classes = [parsers.MultiPartParser, parsers.FormParser]

    def post(self, request, prid):
        print(f"DEBUG: Upload request for {prid}")
        print(f"DEBUG: FILES in request: {request.FILES.keys()}")
        print(f"DEBUG: DATA in request: {request.data.keys()}")
        try:
            app = Application.objects.get(prid=prid)
        except Application.DoesNotExist:
            print(f"DEBUG: Application {prid} not found")
            return Response({"error": "Application not found"}, status=404)

        serializer = DocumentUploadSerializer(app, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            print(f"DEBUG: Upload successful for {prid}")
            return Response({
                "id": "mosip.prereg.document.upload",
                "version": "1.0",
                "responsetime": timezone.now().isoformat(),
                "response": {
                    "documentId": f"DOC{app.prid}", # Fixed from app.id
                    "status": "Uploaded"
                },
                "errors": None
            }, status=status.HTTP_201_CREATED)
        return Response({"errors": serializer.errors}, status=400)


@method_decorator(csrf_exempt, name='dispatch')
class ApplicationStatusView(APIView):
    """GET /api/status/<prid>/ — Get application status"""
    permission_classes = [AllowAny]
    authentication_classes = []
    def get(self, request, prid):
        try:
            app = Application.objects.get(prid=prid)
        except Application.DoesNotExist:
            return Response({"error": "PRID not found"}, status=404)

        return Response({
            "id": "mosip.prereg.status",
            "version": "1.0",
            "responsetime": timezone.now().isoformat(),
            "response": {
                "preRegistrationId": app.prid,
                "status": app.status,
                "fullName": app.full_name,
                "nationality": app.nationality,
                "purpose": app.purpose,
                "createdDateTime": app.created_at.isoformat(),
                "updatedDateTime": app.updated_at.isoformat(),
                "hasPassport": bool(app.passport_doc),
                "hasSelfie":   bool(app.selfie_doc),
                "hasVisa":     bool(app.visa_doc),
            },
            "errors": None,
        })


@method_decorator(csrf_exempt, name='dispatch')
class ApplicationListView(APIView):
    """GET /api/applications/ — Officer: list all applications"""
    permission_classes = [AllowAny]
    authentication_classes = []
    def get(self, request):
        status_filter = request.query_params.get('status', None)
        apps = Application.objects.all()
        if status_filter:
            apps = apps.filter(status=status_filter)
        serializer = ApplicationSerializer(apps, many=True)
        return Response({
            "id": "mosip.prereg.applications",
            "version": "1.0",
            "response": serializer.data,
            "errors": None,
        })


@method_decorator(csrf_exempt, name='dispatch')
class ApplicationUpdateView(APIView):
    """PATCH /api/applications/<prid>/update/ — Officer: approve or reject"""
    permission_classes = [AllowAny]
    authentication_classes = []
    def patch(self, request, prid):
        try:
            app = Application.objects.get(prid=prid)
        except Application.DoesNotExist:
            return Response({"error": "Application not found"}, status=404)

        serializer = StatusUpdateSerializer(app, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            
            if serializer.validated_data.get('status') == 'approved':
                app.approved_at = timezone.now()
                app.save(update_fields=['approved_at'])
                
                try:
                    scan_url, qr_base64 = generate_qr_code(app)
                    app.refresh_from_db()
                    
                    # Run synchronously to avoid issues in dev server threading suppressing emails.
                    success = send_approval_email(app, qr_base64)
                    if success:
                        app.approval_email_sent = True
                        app.save(update_fields=['approval_email_sent'])
                        logging.getLogger(__name__).info(f"Email sent successfully to {app.email}")
                    else:
                        logging.getLogger(__name__).error(f"Failed to send email to {app.email}")

                except Exception as e:
                    import logging
                    logging.getLogger(__name__).error(f"QR/email error: {str(e)}")

            return Response({
                "id": "mosip.prereg.update",
                "version": "1.0",
                "response": {
                    "preRegistrationId": app.prid,
                    "status": app.status,
                },
                "errors": None,
            })
        return Response({"errors": serializer.errors}, status=400)


@method_decorator(csrf_exempt, name='dispatch')
class ScanQRView(APIView):
    """GET /api/scan/<qr_token>/ — Public QR scan endpoint"""
    permission_classes = [AllowAny]
    authentication_classes = []
    
    def get(self, request, qr_token):
        try:
            app = Application.objects.get(qr_token=qr_token)
        except Application.DoesNotExist:
            return Response({'detail': 'Invalid QR code. This token does not exist.'}, status=status.HTTP_404_NOT_FOUND)

        if app.status != 'approved':
            return Response({
                'detail': 'This entry has not been approved.',
                'status': app.status,
            }, status=status.HTTP_403_FORBIDDEN)

        return Response({
            'status': 'APPROVED',
            'qr_token': str(app.qr_token),
            'approved_at': app.approved_at.isoformat() if app.approved_at else None,
            'traveler': {
                'full_name': app.full_name,
                'nationality': app.nationality,
                'date_of_birth': str(app.dob),
                'purpose_of_entry': app.purpose,
            },
            'entry': {
                'id': str(app.prid),
                'risk_score': app.risk_score,
            }
        }, status=status.HTTP_200_OK)
