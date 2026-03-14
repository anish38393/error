from rest_framework import serializers
from .models import Application

class ApplicationSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Application
        fields = '__all__' # Fixed from _all_ to __all__
        read_only_fields = ['prid', 'created_at', 'updated_at']

class ApplicationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Application
        fields = ['full_name', 'email', 'dob', 'nationality', 'purpose']

class DocumentUploadSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Application
        fields = ['passport_doc', 'selfie_doc', 'visa_doc']

class StatusUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Application
        fields = ['status']
