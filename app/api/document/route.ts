import { supabase } from "@/lib/supabase";

// Valid MOSIP document categories and their allowed types
const DOCUMENT_SCHEMA: Record<string, string[]> = {
  POI: ["passport", "voter_id", "aadhaar", "pan", "driving_license"],
  POA: ["aadhaar", "utility_bill", "bank_statement", "rent_agreement"],
  POB: ["birth_certificate", "school_certificate"],
  POR: ["passport", "visa", "residence_permit"],
};

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function mosipError(code: string, message: string, status = 400) {
  return Response.json(
    {
      id: "mosip.prereg.document.upload",
      version: "1.0",
      responsetime: new Date().toISOString(),
      response: null,
      errors: [{ errorCode: code, message }],
    },
    { status }
  );
}

export async function POST(request: Request) {
  let formData: FormData;

  // ── 1. Parse multipart form data ────────────────────
  try {
    formData = await request.formData();
  } catch {
    return mosipError("PRG_DOC_001", "Request must be multipart/form-data");
  }

  // ── 2. Extract & validate fields ────────────────────
  const preRegistrationId = formData.get("preRegistrationId") as string | null;
  const documentCategory  = (formData.get("documentCategory") as string | null)?.toUpperCase();
  const documentType      = formData.get("documentType") as string | null;
  const file              = formData.get("file") as File | null;

  if (!preRegistrationId || !preRegistrationId.startsWith("PR")) {
    return mosipError("PRG_DOC_002", "Valid preRegistrationId (starting with 'PR') is required");
  }

  if (!documentCategory || !(documentCategory in DOCUMENT_SCHEMA)) {
    return mosipError(
      "PRG_DOC_003",
      `Invalid documentCategory. Allowed: ${Object.keys(DOCUMENT_SCHEMA).join(", ")}`
    );
  }

  if (!documentType || !DOCUMENT_SCHEMA[documentCategory].includes(documentType)) {
    return mosipError(
      "PRG_DOC_004",
      `Invalid documentType for category ${documentCategory}. Allowed: ${DOCUMENT_SCHEMA[documentCategory].join(", ")}`
    );
  }

  // ── 3. Validate uploaded file ────────────────────────
  if (!file || file.size === 0) {
    return mosipError("PRG_DOC_005", "A non-empty file must be uploaded under the 'file' field");
  }

  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return mosipError(
      "PRG_DOC_006",
      `Unsupported file type '${file.type}'. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}`
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return mosipError("PRG_DOC_007", "File size exceeds the 5 MB limit");
  }

  // ── 4. Upload to Supabase Storage ────────────────────
  const fileExt = file.name.split('.').pop();
  const fileName = `${preRegistrationId}/${documentCategory}_${documentType}_${Date.now()}.${fileExt}`;
  
  const { data: uploadData, error: uploadError } = await supabase.storage
    .from("documents")
    .upload(fileName, file);

  if (uploadError) {
    return mosipError("STORAGE_ERROR", uploadError.message, 500);
  }

  // ── 5. Save metadata to Database ─────────────────────
  const { error: dbError } = await supabase
    .from("documents")
    .insert([
      {
        application_id: preRegistrationId,
        category: documentCategory,
        type: documentType,
        file_path: uploadData.path,
        file_name: file.name,
        file_size: file.size,
      },
    ]);

  if (dbError) {
    // Cleanup storage on DB error
    await supabase.storage.from("documents").remove([uploadData.path]);
    return mosipError("DB_ERROR", dbError.message, 500);
  }

  // ── 6. Return MOSIP-format success response ──────────
  const now = new Date().toISOString();

  return Response.json(
    {
      id: "mosip.prereg.document.upload",
      version: "1.0",
      responsetime: now,
      response: {
        documentId:        "DOC" + Date.now(),
        documentName:      file.name,
        documentCategory,
        documentType,
        preRegistrationId,
        docFileFormat:     file.type,
        docFileSize:       file.size,
        status:            "uploaded",
        uploadedDateTime:  now,
      },
      errors: null,
    },
    { status: 201 }
  );
}

