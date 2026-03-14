import qrcode
import qrcode.constants
from io import BytesIO
from django.core.files.base import ContentFile
import base64

def generate_qr_code(app):
    """
    Generates a QR code image for the given Application instance.
    The QR encodes the scan URL: http://localhost:3000/scan/{app.qr_token}
    Saves the image to app.qr_code_image field.
    Returns (scan_url: str, qr_base64: str) — base64 is used in the email.
    """
    scan_url = f"http://localhost:3000/scan/{app.qr_token}"

    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=4,
    )
    qr.add_data(scan_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")

    buffer = BytesIO()
    img.save(buffer, format='PNG')
    buffer.seek(0)

    filename = f"qr_{app.qr_token}.png"
    app.qr_code_image.save(filename, ContentFile(buffer.getvalue()), save=True)

    buffer.seek(0)
    qr_base64 = base64.b64encode(buffer.read()).decode('utf-8')

    return scan_url, qr_base64
