from django.urls import path
from . import views

urlpatterns = [
    path('preregister/',                    views.PreRegisterView.as_view()),
    path('documents/<str:prid>/',           views.DocumentUploadView.as_view()),
    path('status/<str:prid>/',              views.ApplicationStatusView.as_view()),
    path('applications/',                   views.ApplicationListView.as_view()),
    path('applications/<str:prid>/update/', views.ApplicationUpdateView.as_view()),
    path('applications/<str:prid>/update/', views.ApplicationUpdateView.as_view()),
    path('scan/<uuid:qr_token>/',           views.ScanQRView.as_view()),
]
