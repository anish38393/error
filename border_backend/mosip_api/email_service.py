import logging
import base64
from email.mime.image import MIMEImage
from django.core.mail import EmailMultiAlternatives
from django.conf import settings

logger = logging.getLogger(__name__)

def send_approval_email(app, qr_base64):
    """
    Sends an HTML approval email to app.email.
    Embeds the QR code as a CID MIME attachment (works in Gmail/Outlook).
    Returns True on success, False on failure.
    Never raises — all exceptions are caught and logged.
    """
    try:
        subject = "Border Entry Approved — Antigravity Border Management System"
        from_email = settings.DEFAULT_FROM_EMAIL
        to_email = app.email

        approved_at_str = app.approved_at.strftime('%d %b %Y %H:%M') if app.approved_at else 'N/A'

        # Use CID reference — This is supported by Gmail, Outlook, Apple Mail
        html_body = f"""
        <html>
        <head>
          <style>
            body {{ font-family: Arial, sans-serif; background-color: #f4f7f6; color: #333; margin: 0; padding: 20px; }}
            .container {{ max-width: 600px; margin: 0 auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }}
            .header {{ background: #1677ff; color: #fff; padding: 20px; text-align: center; }}
            .header h1 {{ margin: 0; font-size: 24px; }}
            .content {{ padding: 30px; line-height: 1.6; }}
            .details-table {{ width: 100%; border-collapse: collapse; margin: 20px 0; }}
            .details-table th, .details-table td {{ padding: 10px; border-bottom: 1px solid #eee; text-align: left; }}
            .details-table th {{ width: 40%; color: #666; }}
            .qr-section {{ text-align: center; margin: 30px 0; padding: 20px; background: #f9f9f9; border-radius: 8px; border: 2px dashed #1677ff; }}
            .qr-section img {{ width: 220px; height: 220px; display: block; margin: 0 auto 16px; }}
            .footer {{ text-align: center; padding: 20px; color: #888; font-size: 12px; border-top: 1px solid #eee; }}
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✓ Entry Approved</h1>
              <p>Your border entry has been officially approved</p>
            </div>
            <div class="content">
              <p>Dear {app.full_name},</p>
              <p>Your border entry application has been reviewed and approved by an authorized border officer. Please find your entry details below.</p>
              
              <h3>Entry Details</h3>
              <table class="details-table">
                <tr><th>Full Name</th><td>{app.full_name}</td></tr>
                <tr><th>Application PRID</th><td>{app.prid}</td></tr>
                <tr><th>Nationality</th><td>{app.nationality}</td></tr>
                <tr><th>Date of Birth</th><td>{app.dob}</td></tr>
                <tr><th>Approved At</th><td>{approved_at_str}</td></tr>
              </table>

              <div class="qr-section">
                <h3 style="color:#1677ff; margin-top:0;">Entry QR Code / प्रवेश क्यूआर कोड</h3>
                <img src="cid:qr_code_image" alt="Entry QR Code" />
                <p><strong>Present this QR code at the security checkpoint.</strong></p>
                <p>सुरक्षा चौकी पर यह क्यूआर कोड प्रस्तुत करें।</p>
                
                <div style="margin-top:20px; padding:15px; background:#fff; border:1px solid #ddd; border-radius:6px; font-family:monospace;">
                  <p style="margin:0; font-size:12px; color:#666;">Manual Verification Token / मैन्युअल सत्यापन टोकन:</p>
                  <p style="margin:5px 0 0; font-size:16px; font-weight:bold; color:#1677ff;">{app.qr_token}</p>
                </div>
                <p style="font-size:12px; color:#666; margin-top:10px;">
                  If scanning fails, please show this token to the officer.<br>
                  यदि स्कैन विफल हो जाता है, तो कृपया अधिकारी को यह टोकन दिखाएं।
                </p>
              </div>

              <p style="color: #d9363e; font-size: 14px;">
                <strong>Important / महत्वपूर्ण:</strong> This QR code is unique to your entry. Do not share it with others.<br>
                यह क्यूआर कोड आपके प्रवेश के लिए अद्वितीय है। इसे दूसरों के साथ साझा न करें।
              </p>
            </div>
            <div class="footer">
              <p>This is an automated message from the Antigravity Border Management System.</p>
              <p>Please do not reply to this email. For inquiries contact your local border authority.</p>
            </div>
          </div>
        </body>
        </html>
        """

        msg = EmailMultiAlternatives(subject, '', from_email, [to_email])
        msg.attach_alternative(html_body, "text/html")

        # Attach QR code as inline image using CID
        qr_bytes = base64.b64decode(qr_base64)
        mime_img = MIMEImage(qr_bytes, _subtype="png")
        mime_img.add_header('Content-ID', '<qr_code_image>')
        mime_img.add_header('Content-Disposition', 'inline', filename='qr_code.png')
        msg.attach(mime_img)

        msg.send()
        logger.info(f"Approval email with QR code sent to {to_email}")
        return True

    except Exception as e:
        logger.error(f"Failed to send approval email to {app.email}: {str(e)}")
        return False
