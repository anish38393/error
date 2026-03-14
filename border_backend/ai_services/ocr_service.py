import base64
import json
import mimetypes
import os
import re
import shutil

import pytesseract
import requests
from PIL import Image, ImageEnhance
from django.conf import settings

try:
    from passporteye import read_mrz
except ImportError:
    read_mrz = None


def _clean_text(value):
    return re.sub(r"\s+", " ", (value or "").replace("<", " ")).strip()


def _parse_mrz_text(raw_text: str):
    lines = [re.sub(r"\s+", "", line).upper() for line in raw_text.splitlines() if line.strip()]
    mrz_lines = [line for line in lines if len(line) >= 30]

    if len(mrz_lines) < 2:
        return None

    line1 = mrz_lines[0]
    line2 = mrz_lines[1]

    surname = ""
    names = ""
    if "<<" in line1:
        parts = line1[5:].split("<<", 1)
        surname = _clean_text(parts[0])
        names = _clean_text(parts[1] if len(parts) > 1 else "")

    passport_number = line2[0:9].replace("<", "") or ""
    nationality = line2[10:13].replace("<", "") or ""
    date_of_birth = line2[13:19] or ""
    gender = line2[20:21].replace("<", "") or ""
    expiry_date = line2[21:27] or ""

    return {
        "full_name": _clean_text(f"{names} {surname}"),
        "passport_number": passport_number,
        "nationality": nationality,
        "date_of_birth": date_of_birth,
        "expiry_date": expiry_date,
        "gender": gender,
        "country_code": line1[2:5].replace("<", "") or nationality,
        "is_valid_mrz": False,
        "raw_text": raw_text,
        "ocr_provider": "tesseract",
    }


def _extract_text_from_response(payload):
    if isinstance(payload.get("output_text"), str) and payload.get("output_text").strip():
        return payload["output_text"]

    for item in payload.get("output", []):
        for content in item.get("content", []):
            text = content.get("text")
            if isinstance(text, str) and text.strip():
                return text
            refusal = content.get("refusal")
            if isinstance(refusal, str) and refusal.strip():
                raise ValueError(refusal)

    raise ValueError("OpenAI OCR response did not contain any text output.")


def _extract_passport_data_openai(image_path: str):
    api_key = getattr(settings, "OPENAI_API_KEY", "") or os.environ.get("OPENAI_API_KEY", "")
    model = getattr(settings, "OPENAI_OCR_MODEL", "") or os.environ.get("OPENAI_OCR_MODEL", "gpt-4.1-mini")

    if not api_key:
        return None

    mime_type = mimetypes.guess_type(image_path)[0] or "image/jpeg"
    with open(image_path, "rb") as image_file:
        encoded = base64.b64encode(image_file.read()).decode("utf-8")

    payload = {
        "model": model,
        "input": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "input_text",
                        "text": (
                            "Extract passport details from this image and return only valid JSON. "
                            "Use these exact keys: full_name, passport_number, nationality, "
                            "date_of_birth, expiry_date, gender, country_code, is_valid_mrz, raw_text. "
                            "Use empty strings for unknown text fields. Use true or false for is_valid_mrz. "
                            "Use nationality as the full country name when identifiable. "
                            "Use date format YYYY-MM-DD when possible."
                        ),
                    },
                    {
                        "type": "input_image",
                        "image_url": f"data:{mime_type};base64,{encoded}",
                        "detail": "high",
                    },
                ],
            }
        ],
        "text": {
            "format": {
                "type": "json_schema",
                "name": "passport_ocr",
                "strict": True,
                "schema": {
                    "type": "object",
                    "properties": {
                        "full_name": {"type": "string"},
                        "passport_number": {"type": "string"},
                        "nationality": {"type": "string"},
                        "date_of_birth": {"type": "string"},
                        "expiry_date": {"type": "string"},
                        "gender": {"type": "string"},
                        "country_code": {"type": "string"},
                        "is_valid_mrz": {"type": "boolean"},
                        "raw_text": {"type": "string"},
                    },
                    "required": [
                        "full_name",
                        "passport_number",
                        "nationality",
                        "date_of_birth",
                        "expiry_date",
                        "gender",
                        "country_code",
                        "is_valid_mrz",
                        "raw_text",
                    ],
                    "additionalProperties": False,
                },
            }
        },
    }

    try:
        response = requests.post(
            "https://api.openai.com/v1/responses",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=60,
        )
        response.raise_for_status()
    except requests.HTTPError as exc:
        details = ""
        if exc.response is not None:
            try:
                error_payload = exc.response.json()
                details = (
                    error_payload.get("error", {}).get("message")
                    or error_payload.get("message")
                    or exc.response.text
                )
            except Exception:
                details = exc.response.text
            raise ValueError(f"OpenAI API {exc.response.status_code}: {details}") from exc
        raise

    output_text = _extract_text_from_response(response.json())
    parsed = json.loads(output_text)
    parsed["ocr_provider"] = "openai"
    return parsed


def _has_tesseract():
    configured = getattr(settings, "TESSERACT_CMD", "")
    return bool((configured and os.path.exists(configured)) or shutil.which("tesseract"))


def _extract_passport_data_tesseract(image_path: str):
    configured = getattr(settings, "TESSERACT_CMD", "")
    pytesseract.pytesseract.tesseract_cmd = configured or pytesseract.pytesseract.tesseract_cmd

    img = Image.open(image_path).convert("L")
    wpercent = 1200 / float(img.size[0])
    hsize = int(float(img.size[1]) * float(wpercent))
    resample_filter = getattr(getattr(Image, "Resampling", Image), "LANCZOS", Image.LANCZOS)
    img = img.resize((1200, hsize), resample_filter)

    enhancer = ImageEnhance.Contrast(img)
    img = enhancer.enhance(1.5)

    width, height = img.size
    mrz_top = int(height * 0.75)
    mrz_region = img.crop((0, mrz_top, width, height))

    if read_mrz:
        try:
            mrz_obj = read_mrz(image_path)
            if mrz_obj:
                parsed = mrz_obj.to_dict()
                return {
                    "full_name": _clean_text(f"{parsed.get('names', '')} {parsed.get('surname', '')}"),
                    "passport_number": parsed.get("number") or "",
                    "nationality": parsed.get("nationality") or "",
                    "date_of_birth": parsed.get("date_of_birth") or "",
                    "expiry_date": parsed.get("expiration_date") or "",
                    "gender": parsed.get("sex") or "",
                    "country_code": parsed.get("country") or "",
                    "is_valid_mrz": True,
                    "raw_text": "",
                    "ocr_provider": "tesseract",
                }
        except Exception:
            pass

    mrz_text = pytesseract.image_to_string(mrz_region, config="--psm 6")
    parsed_text = _parse_mrz_text(mrz_text)
    if parsed_text:
        return parsed_text

    return {
        "full_name": "",
        "passport_number": "",
        "nationality": "",
        "date_of_birth": "",
        "expiry_date": "",
        "gender": "",
        "country_code": "",
        "is_valid_mrz": False,
        "raw_text": mrz_text,
        "ocr_provider": "tesseract",
    }


def extract_passport_data(image_path: str):
    tesseract_error = None

    if _has_tesseract():
        try:
            return _extract_passport_data_tesseract(image_path)
        except Exception as exc:
            tesseract_error = str(exc)

    try:
        openai_result = _extract_passport_data_openai(image_path)
        if openai_result:
            return openai_result
    except Exception as exc:
        openai_error = str(exc)
        if tesseract_error:
            return {"error": f"Tesseract OCR failed: {tesseract_error}. OpenAI OCR failed: {openai_error}"}
        return {"error": f"OpenAI OCR failed: {openai_error}"}

    if tesseract_error:
        return {"error": f"Tesseract OCR failed: {tesseract_error}. Configure OPENAI_API_KEY to use OpenAI OCR fallback."}

    return {
        "error": (
            f"{getattr(settings, 'TESSERACT_CMD', 'Tesseract')} is not installed or it's not in your PATH. "
            "Set OPENAI_API_KEY to enable OpenAI OCR fallback."
        )
    }
