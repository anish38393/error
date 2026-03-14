from django.db import models
import random
import string
import uuid as uuid_lib

import string

def generate_prid():
    return "PR" + ''.join(random.choices(string.digits, k=10))

class Application(models.Model):
    STATUS_CHOICES = [
        ('pending',  'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    prid         = models.CharField(max_length=20, unique=True, primary_key=True, default=generate_prid)
    full_name    = models.CharField(max_length=200)
    email        = models.EmailField()
    dob          = models.DateField()
    nationality  = models.CharField(max_length=100)
    purpose      = models.CharField(max_length=100)
    status       = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    risk_score   = models.IntegerField(default=0)

    # Documents
    passport_doc = models.FileField(upload_to='docs/passports/', null=True, blank=True)
    selfie_doc   = models.FileField(upload_to='docs/selfies/',   null=True, blank=True)
    visa_doc     = models.FileField(upload_to='docs/visas/',     null=True, blank=True)

    # QR and Approval Handling
    qr_token = models.UUIDField(default=uuid_lib.uuid4, unique=True, editable=False)
    qr_code_image = models.ImageField(upload_to='qr_codes/', null=True, blank=True)
    approval_email_sent = models.BooleanField(default=False)
    approved_at = models.DateTimeField(null=True, blank=True)

    created_at   = models.DateTimeField(auto_now_add=True)
    updated_at   = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        db_table = 'mosip_applications' # New table for refined schema

    def __str__(self):
        return f"{self.prid} — {self.full_name} ({self.status})"
