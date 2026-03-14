"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Upload, Camera, FileText, User, Globe, CheckCircle, Loader2, MessageSquare } from "lucide-react";

type Lang = "en" | "hi";

const t: Record<string, Record<Lang, string>> = {
  title:      { en: "Digital Border Management", hi: "डिजिटल सीमा प्रबंधन" },
  subtitle:   { en: "Secure Cross-Border Pre-Registration", hi: "सुरक्षित सीमा-पार पूर्व-पंजीकरण" },
  fullName:   { en: "Full Name (as on passport)", hi: "पूरा नाम (पासपोर्ट अनुसार)" },
  email:      { en: "Email Address", hi: "ईमेल पता" },
  dob:        { en: "Date of Birth", hi: "जन्म तिथि" },
  nationality:{ en: "Nationality", hi: "राष्ट्रीयता" },
  purpose:    { en: "Purpose of Visit", hi: "यात्रा का उद्देश्य" },
  passport:   { en: "Upload Passport", hi: "पासपोर्ट अपलोड करें" },
  selfie:     { en: "Upload Selfie", hi: "सेल्फी अपलोड करें" },
  visa:       { en: "Upload Visa", hi: "वीज़ा अपलोड करें" },
  submit:     { en: "Submit Pre-Registration", hi: "पूर्व-पंजीकरण जमा करें" },
  submitting: { en: "Submitting...", hi: "जमा हो रहा है..." },
  required:   { en: "All fields are required", hi: "सभी फ़ील्ड आवश्यक हैं" },
};

// Document categories that map to each file upload slot
const DOC_META = {
  passport: { documentCategory: "POI", documentType: "passport" },
  selfie:   { documentCategory: "POI", documentType: "aadhaar"  }, // selfie grouped under POI
  visa:     { documentCategory: "POR", documentType: "visa"     },
} as const;

// ── Voice Button Component ──────────────────────────
function VoiceButton({ lang, onResult }: { lang: Lang; onResult: (text: string) => void }) {
  const [listening, setListening] = useState(false);

  const startListening = () => {
    // @ts-ignore
    const SR = window.webkitSpeechRecognition || window.SpeechRecognition;
    if (!SR) return;
    const recognition = new SR();
    recognition.lang = lang === "hi" ? "hi-IN" : "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListening(true);
    recognition.start();
    recognition.onresult = (e: any) => {
      const spoken = e.results[0][0].transcript;
      onResult(spoken);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend  = () => setListening(false);
  };

  return (
    <button
      type="button"
      onClick={startListening}
      className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
        listening
          ? "bg-red-500 animate-pulse shadow-lg shadow-red-200"
          : "bg-navy hover:bg-blue-900"
      }`}
    >
      <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
        <path d="M12 1a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V5a4 4 0 0 1 4-4zm0 2a2 2 0 0 0-2 2v6a2 2 0 0 0 4 0V5a2 2 0 0 0-2-2zm-1 15.93V21h2v-2.07A8.001 8.001 0 0 0 20 11h-2a6 6 0 0 1-12 0H4a8.001 8.001 0 0 0 7 7.93z"/>
      </svg>
    </button>
  );
}


export default function MigrantPage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("en");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);

  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [form, setForm] = useState({
    fullName: "", email: "", dob: "", nationality: "", purpose: "", note: "",
  });

  const [files, setFiles] = useState<{
    passport: File | null; selfie: File | null; visa: File | null;
  }>({ passport: null, selfie: null, visa: null });

  const handleField = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleFile = (key: keyof typeof files) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.[0]) setFiles({ ...files, [key]: e.target.files[0] });
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // ── Client-side validation ────────────────────────
    if (!form.fullName || !form.email || !form.dob || !form.nationality || !form.purpose) {
      setError(t.required[lang]);
      return;
    }
    if (!files.passport || !files.selfie || !files.visa) {
      setError(lang === "en" ? "Please upload all 3 documents" : "कृपया सभी 3 दस्तावेज़ अपलोड करें");
      return;
    }

    setLoading(true);
    try {
      // ── Step 1: Create Application ──
      const appRes = await fetch("http://localhost:8000/api/preregister/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          full_name:   form.fullName,
          email:       form.email,
          dob:         form.dob,
          nationality: form.nationality,
          purpose:     form.purpose,
        }),
      });

      const contentType = appRes.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await appRes.text();
        console.error("Non-JSON response received:", text);
        throw new Error(`Server returned non-JSON response (${appRes.status}). Please check backend logs.`);
      }

      const appData = await appRes.json();

      if (!appRes.ok) {
        throw new Error(appData.errors ? JSON.stringify(appData.errors) : "Failed to create application");
      }

      const prid: string = appData.response.preRegistrationId;

      // ── Step 2: Upload Documents (Separate call as per user's views.py) ──
      const docFd = new FormData();
      if (files.passport) docFd.append("passport_doc", files.passport);
      if (files.selfie)   docFd.append("selfie_doc",   files.selfie);
      if (files.visa)     docFd.append("visa_doc",     files.visa);

      const docRes = await fetch(`http://localhost:8000/api/documents/${prid}/`, {
        method: "POST",
        body: docFd,
      });

      if (!docRes.ok) {
        let docError = "Failed to upload documents";
        try {
          const docData = await docRes.json();
          docError = docData.errors ? JSON.stringify(docData.errors) : (docData.error || docError);
        } catch (e) {}
        throw new Error(docError);
      }

      // ── Step 3: Redirect to status tracker ───────────
      router.push(`/status/${prid}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed. Please try again.");
      setLoading(false);
    }
  };

  const FileUploadBox = ({
    label, fileKey, icon: Icon,
  }: {
    label: string; fileKey: keyof typeof files; icon: React.ElementType;
  }) => (
    <label className="flex flex-col items-center justify-center border-2 border-dashed border-saffron rounded-xl p-5 cursor-pointer hover:bg-orange-50 transition-all">
      <input type="file" className="hidden" accept="image/*,.pdf" onChange={handleFile(fileKey)} />
      {files[fileKey] ? (
        <>
          <CheckCircle className="w-8 h-8 text-green-500 mb-1" />
          <span className="text-xs text-green-600 text-center truncate max-w-full">
            {files[fileKey]!.name}
          </span>
        </>
      ) : (
        <>
          <Icon className="w-8 h-8 text-saffron mb-1" />
          <span className="text-xs text-gray-500 text-center">{label}</span>
          <span className="text-[10px] text-gray-400 mt-1">JPG / PNG / PDF</span>
        </>
      )}
    </label>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Nav */}
      <header className="glass-nav text-white px-6 py-3 flex items-center justify-between shadow sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
            <span className="text-navy text-xs font-bold">🇮🇳</span>
          </div>
          <div>
            <div className="text-sm font-bold">{t.title[lang]}</div>
            <div className="text-[10px] text-blue-200">Ministry of Home Affairs, Govt. of India</div>
          </div>
        </div>
        <button
          onClick={() => setLang(lang === "en" ? "hi" : "en")}
          className="flex items-center gap-1 text-xs bg-white text-navy px-3 py-1 rounded-full font-medium shadow-sm hover:bg-gray-100 transition-colors"
        >
          <Globe className="w-3 h-3" />
          {lang === "en" ? "हिन्दी" : "English"}
        </button>
      </header>

      {/* Tricolor stripe */}
      <div className="flex h-1">
        <div className="flex-1 bg-saffron" />
        <div className="flex-1 bg-white border-y border-gray-200" />
        <div className="flex-1" style={{ backgroundColor: "#138808" }} />
      </div>

      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-navy">{t.title[lang]}</h1>
          <p className="text-gray-500 text-sm mt-1">{t.subtitle[lang]}</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 space-y-5">
          {/* Personal Info */}
          <section>
            <h2 className="text-sm font-semibold text-saffron uppercase tracking-wide mb-3 flex items-center gap-2">
              <User className="w-4 h-4" />
              {lang === "en" ? "Personal Information" : "व्यक्तिगत जानकारी"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">{t.fullName[lang]}</label>
                <input
                  name="fullName" value={form.fullName} onChange={handleField}
                  placeholder="John Doe"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">{t.email[lang]}</label>
                <input
                  name="email" type="email" value={form.email} onChange={handleField}
                  placeholder="john@example.com"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">{t.dob[lang]}</label>
                <input
                  name="dob" type="date" value={form.dob} onChange={handleField}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">{t.nationality[lang]}</label>
                <select
                  name="nationality" value={form.nationality} onChange={handleField}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                >
                  <option value="">{lang === "en" ? "Select country" : "देश चुनें"}</option>
                  {["Bangladesh","Myanmar","Nepal","Pakistan","Sri Lanka","Afghanistan","Other"].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">{t.purpose[lang]}</label>
                <select
                  name="purpose" value={form.purpose} onChange={handleField}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                >
                  <option value="">{lang === "en" ? "Select purpose" : "उद्देश्य चुनें"}</option>
                  {["Work Visa","Medical","Tourism","Study","Family Visit","Transit","Asylum"].map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              {/* Note field */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {lang === "en" ? "Additional Note for Officer (Optional)" : "अधिकारी के लिए अतिरिक्त नोट (वैकल्पिक)"}
                </label>
                <textarea
                  name="note"
                  value={form.note}
                  onChange={(e: any) => setForm({ ...form, note: e.target.value })}
                  rows={2}
                  placeholder={lang === "en" ? "Extra details about your visit..." : "अपनी यात्रा के बारे में अतिरिक्त विवरण..."}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
            </div>
          </section>

          <hr className="border-gray-100" />

          {/* Document Upload */}
          <section>
            <h2 className="text-sm font-semibold text-saffron uppercase tracking-wide mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              {lang === "en" ? "Document Upload" : "दस्तावेज़ अपलोड"}
            </h2>
            <div className="grid grid-cols-3 gap-3">
              <FileUploadBox label={t.passport[lang]} fileKey="passport" icon={FileText} />
              <FileUploadBox label={t.selfie[lang]}   fileKey="selfie"   icon={Camera}   />
              <FileUploadBox label={t.visa[lang]}     fileKey="visa"     icon={Upload}    />
            </div>
          </section>

          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg px-4 py-2">
              {error}
            </div>
          )}

          {/* Voice Input */}
          {mounted && typeof window !== "undefined" && "webkitSpeechRecognition" in window && (
            <div className="flex items-center gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
              <VoiceButton
                lang={lang}
                onResult={(text) => {
                  if (!form.fullName) {
                    setForm(f => ({ ...f, fullName: text }));
                  } else {
                    setForm(f => ({ ...f, note: (f.note ? f.note + " " : "") + text }));
                  }
                }}
              />
              <div className="flex-1">
                <p className="text-[11px] font-bold text-blue-700">
                  {lang === "en" ? "Voice Assistant" : "आवाज़ सहायक"}
                </p>
                <p className="text-[10px] text-blue-500 leading-tight mt-0.5">
                  {lang === "en"
                    ? "Speak your name or add a message for the officer."
                    : "अपना नाम बोलें या अधिकारी के लिए एक संदेश जोड़ें।"}
                </p>
              </div>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full btn-saffron py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60 animate-shimmer"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> {t.submitting[lang]}</>
            ) : (
              <>{t.submit[lang]}</>
            )}
          </button>

          <p className="text-center text-[10px] text-gray-400">
            🔒 {lang === "en"
              ? "Your data is encrypted and processed under MOSIP standards"
              : "आपका डेटा MOSIP मानकों के अनुसार एन्क्रिप्टेड है"}
          </p>
        </form>
      </main>

      {/* ── Floating AI Chat Widget ─────────────────────────── */}
      {mounted && (
        <>
          {/* Floating toggle button */}
          <button
            onClick={() => setChatOpen(o => !o)}
            title="Chat with AI Assistant"
            style={{
              position: 'fixed', bottom: '24px', right: '24px', zIndex: 9999,
              width: '56px', height: '56px', borderRadius: '50%',
              background: 'linear-gradient(135deg, #FF9933 0%, #0033A0 100%)',
              border: 'none', cursor: 'pointer', boxShadow: '0 4px 20px rgba(0,0,0,0.25)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'white', fontSize: '22px', transition: 'transform 0.2s',
            }}
          >
            {chatOpen ? '✕' : '💬'}
          </button>

          {/* Chat iframe — fully sandboxed, cannot affect page CSS */}
          {chatOpen && (
            <div style={{
              position: 'fixed', bottom: '92px', right: '24px', zIndex: 9998,
              width: '380px', height: '520px', borderRadius: '16px',
              overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
              border: '1px solid #e2e8f0',
            }}>
              <iframe
                src={`data:text/html;charset=utf-8,${encodeURIComponent(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <link href="https://cdn.jsdelivr.net/npm/@n8n/chat/dist/style.css" rel="stylesheet" />
  <style>body{margin:0;height:100vh;} #chat{height:100vh;}</style>
</head>
<body>
  <div id="chat"></div>
  <script type="module">
    import { createChat } from 'https://cdn.jsdelivr.net/npm/@n8n/chat/dist/chat.bundle.es.js';
    createChat({
      webhookUrl: 'https://setu5689.app.n8n.cloud/webhook/e7564b87-ea67-4890-bdfa-738a73ed3024/chat',
      target: '#chat',
      initialMessages: ['Hello! I can help you with your border pre-registration. What would you like to know?'],
    });
  <\/script>
</body>
</html>`)}`}
                style={{ width: '100%', height: '100%', border: 'none' }}
                title="AI Chat Assistant"
              />
            </div>
          )}
        </>
      )}

    </div>
  );
}
