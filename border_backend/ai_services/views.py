import os

from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from django.views.decorators.csrf import csrf_exempt

from .ocr_service import extract_passport_data

@csrf_exempt
@api_view(["POST"])
@permission_classes([permissions.AllowAny]) # Removing IsAuthenticated to simplify local testing, per project setup
@parser_classes([MultiPartParser, FormParser])
def ocr_view(request):
    file = request.FILES.get("image") or request.FILES.get("file")
    if not file:
        return Response({"error": "No image uploaded"}, status=status.HTTP_400_BAD_REQUEST)

    tmp_path = None
    try:
        from tempfile import NamedTemporaryFile

        with NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.name)[-1] or ".jpg") as tmp:
            for chunk in file.chunks():
                tmp.write(chunk)
            tmp_path = tmp.name

        result = extract_passport_data(tmp_path)
        if isinstance(result, dict) and result.get("error"):
            error_text = str(result["error"])
            status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
            if "OpenAI API" in error_text:
                status_code = status.HTTP_502_BAD_GATEWAY
            return Response(result, status=status_code)

        return Response(result)
    except Exception as exc:
        return Response({"error": str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass
