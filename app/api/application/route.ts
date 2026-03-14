import { supabase } from "@/lib/supabase";

const SUPPORTED_LANGS = ["eng", "hin", "tam", "tel", "kan", "mal", "ben", "guj", "mar", "pan"];

function generatePRID(): string {
  return "PR" + Math.floor(Math.random() * 9_000_000_000 + 1_000_000_000);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(request: Request) {
  let body: { 
    fullName?: string; 
    email?: string; 
    dob?: string; 
    nationality?: string; 
    purpose?: string; 
    note?: string; 
    lang?: string 
  };

  // ── 1. Parse body ────────────────────────────────────
  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        id: "mosip.prereg.create",
        version: "1.0",
        responsetime: new Date().toISOString(),
        response: null,
        errors: [{ errorCode: "PRG_CORE_REQ_015", message: "Invalid JSON in request body" }],
      },
      { status: 400 }
    );
  }

  // ── 2. Validate inputs ───────────────────────────────
  const errors: { errorCode: string; message: string }[] = [];

  if (!body.fullName) errors.push({ errorCode: "PRG_CORE_REQ_016", message: "Full name is required" });
  if (!body.email || !isValidEmail(body.email)) {
    errors.push({ errorCode: "PRG_CORE_REQ_017", message: "Invalid email format" });
  }

  if (body.lang && !SUPPORTED_LANGS.includes(body.lang)) {
    errors.push({
      errorCode: "PRG_CORE_REQ_018",
      message: `Unsupported language code. Allowed: ${SUPPORTED_LANGS.join(", ")}`,
    });
  }

  if (errors.length > 0) {
    return Response.json(
      {
        id: "mosip.prereg.create",
        version: "1.0",
        responsetime: new Date().toISOString(),
        response: null,
        errors,
      },
      { status: 400 }
    );
  }

  // ── 3. Generate PRID & Save to Supabase ──────────────
  const prid = generatePRID();
  const now = new Date().toISOString();

  const { error: dbError } = await supabase
    .from("applications")
    .insert([
      {
        id: prid,
        full_name: body.fullName,
        email: body.email,
        dob: body.dob,
        nationality: body.nationality,
        purpose: body.purpose,
        note: body.note,
        status: "pending",
        risk_score: Math.floor(Math.random() * 30), // Initial random risk
      },
    ]);

  if (dbError) {
    return Response.json(
      {
        id: "mosip.prereg.create",
        version: "1.0",
        responsetime: now,
        response: null,
        errors: [{ errorCode: "DB_ERROR", message: dbError.message }],
      },
      { status: 500 }
    );
  }

  return Response.json(
    {
      id: "mosip.prereg.create",
      version: "1.0",
      responsetime: now,
      response: {
        preRegistrationId: prid,
        status: "Pending_Appointment",
        createdDateTime: now,
        createdBy: body.email || "applicant",
        langCode: body.lang || "eng",
      },
      errors: null,
    },
    { status: 201 }
  );
}

