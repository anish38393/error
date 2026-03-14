"use client";

import { supabase } from "@/lib/supabase";
import { useState, useEffect } from "react";
import {
  CheckCircle, XCircle, Clock, User, FileText,
  Globe, Eye, Shield, Search, BarChart3, Loader2, QrCode, ArrowRight, Upload
} from "lucide-react";
import { useRouter } from "next/navigation";

type Lang    = "en" | "hi";
type Status  = "pending" | "approved" | "rejected";

interface Application {
  id: string;
  name: string;
  nationality: string;
  purpose: string;
  submittedAt: string;
  status: Status;
  flag: string;
  riskScore: number;
}

const getFlag = (nationality: string) => {
  const flags: Record<string, string> = {
    Bangladesh: "🇧🇩",
    Myanmar: "🇲🇲",
    Nepal: "🇳🇵",
    Pakistan: "🇵🇰",
    "Sri Lanka": "🇱🇰",
    Afghanistan: "🇦🇫",
  };
  return flags[nationality] || "🌐";
};

const RISK_LABEL = (score: number, lang: Lang) => {
  if (score < 20) return { label: lang === "en" ? "Low Risk"    : "कम जोखिम",    color: "text-green-600 bg-green-50" };
  if (score < 50) return { label: lang === "en" ? "Medium Risk" : "मध्यम जोखिम", color: "text-amber-600 bg-amber-50"  };
  return              { label: lang === "en" ? "High Risk"   : "उच्च जोखिम",  color: "text-red-600 bg-red-50"    };
};

export default function OfficerPage() {
  const [lang, setLang]       = useState<Lang>("en");
  const [apps, setApps]       = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [selected, setSelected] = useState<Application | null>(null);
  const [filter, setFilter]   = useState<"all" | Status>("all");
  const [scanToken, setScanToken] = useState("");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrResult, setOcrResult] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const res = await fetch("http://localhost:8000/api/applications/");
      const data = await res.json();
      
      if (res.ok && data.response && Array.isArray(data.response)) {
        setApps(data.response.map((app: any) => ({
          id: app.prid,
          name: app.full_name,
          nationality: app.nationality,
          purpose: app.purpose,
          submittedAt: new Date(app.created_at).toLocaleString(),
          status: app.status as Status,
          flag: getFlag(app.nationality),
          riskScore: app.risk_score || 0,
        })));
      }
    } catch (err) {
      console.error("Failed to fetch applications", err);
    }
    setLoading(false);
  };

  const updateStatus = async (id: string, status: Status) => {
    try {
      // id here is the prid
      const res = await fetch(`http://localhost:8000/api/applications/${id}/update/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (res.ok) {
        setApps(prev => prev.map(a => a.id === id ? { ...a, status } : a));
        setSelected(null);
      }
    } catch (err) {
      console.error("Failed to update status", err);
    }
  };

  const handleOcrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0]) return;
    setOcrLoading(true);
    setOcrResult(null);
    
    const formData = new FormData();
    formData.append("image", e.target.files[0]);

    try {
      const res = await fetch("http://localhost:8000/api/ocr/", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      setOcrResult(data);
    } catch (err) {
      console.error("OCR failed", err);
      setOcrResult({ error: "Failed to connect to OCR service." });
    }
    setOcrLoading(false);
  };

  const displayed = apps.filter(a => {
    const matchSearch = a.name.toLowerCase().includes(search.toLowerCase()) ||
                        a.id.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "all" || a.status === filter;
    return matchSearch && matchFilter;
  });

  const counts = {
    pending:  apps.filter(a => a.status === "pending").length,
    approved: apps.filter(a => a.status === "approved").length,
    rejected: apps.filter(a => a.status === "rejected").length,
  };

  const StatusBadge = ({ status }: { status: Status }) => {
    const cfg: Record<Status, { label: string; cls: string; icon: React.ElementType }> = {
      pending:  { label: lang === "en" ? "Pending"  : "लंबित",    cls: "text-amber-600 bg-amber-50",  icon: Clock        },
      approved: { label: lang === "en" ? "Approved" : "स्वीकृत", cls: "text-green-600 bg-green-50", icon: CheckCircle  },
      rejected: { label: lang === "en" ? "Rejected" : "अस्वीकृत", cls: "text-red-600 bg-red-50",    icon: XCircle      },
    };
    const { label, cls, icon: Icon } = cfg[status];
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${cls}`}>
        <Icon className="w-3 h-3" /> {label}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Nav */}
      <header className="glass-nav text-white px-6 py-3 flex items-center justify-between shadow sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-saffron" />
          <div>
            <div className="text-sm font-bold text-left">
              {lang === "en" ? "Officer Verification Dashboard" : "अधिकारी सत्यापन डैशबोर्ड"}
            </div>
            <div className="text-[10px] text-blue-200 text-left">
              {lang === "en" ? "Border Security Force — Authorized Personnel Only" : "सीमा सुरक्षा बल — केवल अधिकृत कर्मी"}
            </div>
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

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: lang === "en" ? "Pending"  : "लंबित",    count: counts.pending,  color: "border-amber-400 text-amber-600",  icon: Clock,       bg: "bg-amber-50"  },
            { label: lang === "en" ? "Approved" : "स्वीकृत", count: counts.approved, color: "border-green-400 text-green-600", icon: CheckCircle, bg: "bg-green-50" },
            { label: lang === "en" ? "Rejected" : "अस्वीकृत", count: counts.rejected, color: "border-red-400 text-red-600",    icon: XCircle,     bg: "bg-red-50"   },
          ].map(({ label, count, color, icon: Icon, bg }) => (
            <div key={label} className={`glass-card rounded-xl p-4 border-l-4 ${color} flex items-center gap-3`}>
              <div className={`${bg} p-2 rounded-lg`}>
                <Icon className={`w-5 h-5 ${color.split(" ")[1]}`} />
              </div>
              <div className="text-left">
                <div className="text-2xl font-bold text-navy">{count}</div>
                <div className="text-xs text-gray-500">{label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Tools Section: QR & OCR */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* QR Scanner */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-3 text-left">
              <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-navy text-sm">
                  {lang === "en" ? "QR Code Scanner" : "क्यूआर कोड स्कैनर"}
                </div>
                <div className="text-xs text-gray-500">
                  {lang === "en" ? "Paste traveler QR token to verify entry" : "प्रवेश सत्यापित करने के लिए यात्री क्यूआर टोकन पेस्ट करें"}
                </div>
              </div>
            </div>
            <form 
              onSubmit={(e) => { e.preventDefault(); if (scanToken) router.push(`/scan/${scanToken.trim()}`); }}
              className="flex w-full sm:w-auto gap-2"
            >
              <input
                type="text"
                value={scanToken}
                onChange={e => setScanToken(e.target.value)}
                placeholder="e.g. 550e840"
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 flex-1 sm:max-w-32 font-mono"
              />
              <button
                type="submit"
                disabled={!scanToken}
                className="bg-navy text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-800 transition-colors disabled:opacity-50 flex items-center gap-1"
              >
                {lang === "en" ? "Scan" : "स्कैन"} <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* OCR Scanner */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-3 text-left">
              <div className="w-10 h-10 rounded-full bg-saffron/10 flex items-center justify-center text-saffron">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-navy text-sm">
                  {lang === "en" ? "Passport OCR Scanner" : "पासपोर्ट ओसीआर स्कैनर"}
                </div>
                <div className="text-xs text-gray-500">
                  {lang === "en" ? "Upload passport image to extract details automatically" : "विवरण निकालने के लिए छवि अपलोड करें"}
                </div>
              </div>
            </div>
            <div className="flex w-full sm:w-auto gap-2 relative">
              <input 
                type="file" 
                accept="image/*"
                onChange={handleOcrUpload}
                disabled={ocrLoading}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                title="Upload Passport Image"
              />
              <button
                disabled={ocrLoading}
                className="bg-saffron text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-orange-500 transition-colors disabled:opacity-50 flex items-center gap-2 w-full justify-center"
              >
                {ocrLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {lang === "en" ? "Upload & Scan" : "अपलोड करें"}
              </button>
            </div>
          </div>
        </div>

        {/* OCR Result Presentation */}
        {ocrResult && (
          <div className="bg-white rounded-2xl shadow-sm border border-saffron/30 p-5 text-left relative overflow-hidden">
             <div className="absolute top-0 left-0 w-1 h-full bg-saffron"></div>
             <div className="flex justify-between items-start mb-3">
               <div>
                  <h3 className="font-bold text-navy">
                    {lang === "en" ? "OCR Extraction Result" : "ओसीआर निष्कर्षण परिणाम"}
                  </h3>
                  {ocrResult.error ? (
                     <p className="text-xs text-red-500 mt-1">{ocrResult.error}</p>
                  ) : (
                     <p className="text-xs text-gray-500 mt-1">
                       Extracted via <span className="font-mono text-saffron">{ocrResult.ocr_provider || 'AI'}</span>
                     </p>
                  )}
               </div>
               <button onClick={() => setOcrResult(null)} className="text-gray-400 hover:text-gray-600">
                  <XCircle className="w-5 h-5" />
               </button>
             </div>
             
             {!ocrResult.error && (
               <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
                  {[
                    { l: "Full Name", v: ocrResult.full_name },
                    { l: "Passport No", v: ocrResult.passport_number },
                    { l: "Nationality", v: ocrResult.nationality },
                    { l: "Date of Birth", v: ocrResult.date_of_birth },
                    { l: "Expiry Date", v: ocrResult.expiry_date },
                    { l: "Gender", v: ocrResult.gender }
                  ].map((field, idx) => (
                    <div key={idx} className="bg-gray-50 rounded p-2 border border-gray-100">
                      <div className="text-[10px] text-gray-400 uppercase tracking-wider">{field.l}</div>
                      <div className="font-semibold text-navy text-sm mt-0.5 truncate" title={field.v || "N/A"}>
                        {field.v || <span className="text-gray-300 italic">Unknown</span>}
                      </div>
                    </div>
                  ))}
               </div>
             )}
          </div>
        )}

        {/* Filters + Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={lang === "en" ? "Search by name or PRID..." : "नाम या PRID से खोजें..."}
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>
          <div className="flex gap-2 text-left">
            {(["all", "pending", "approved", "rejected"] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`text-xs px-3 py-2 rounded-lg font-medium border transition-all ${
                  filter === f
                    ? "bg-navy text-white border-navy"
                    : "bg-white text-gray-600 border-gray-200 hover:border-navy"
                }`}
              >
                {f === "all"      ? (lang === "en" ? "All"      : "सभी")      :
                 f === "pending"  ? (lang === "en" ? "Pending"  : "लंबित")    :
                 f === "approved" ? (lang === "en" ? "Approved" : "स्वीकृत") :
                                    (lang === "en" ? "Rejected" : "अस्वीकृत")}
              </button>
            ))}
          </div>
        </div>

        {/* Applications Table */}
        <div className="bg-white rounded-2xl shadow-md overflow-hidden text-left">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-saffron" />
            <span className="text-sm font-semibold text-navy">
              {lang === "en" ? "Applications" : "आवेदन"} ({displayed.length})
            </span>
          </div>

          <div className="divide-y divide-gray-50">
            {displayed.length === 0 ? (
              <div className="text-center py-10 text-gray-400 text-sm">
                {lang === "en" ? "No applications found" : "कोई आवेदन नहीं मिला"}
              </div>
            ) : (
              displayed.map(app => {
                const risk = RISK_LABEL(app.riskScore, lang);
                return (
                  <div
                    key={app.id}
                    className="px-5 py-4 glass-card cursor-pointer transition-all hover:scale-[1.01] hover:shadow-lg mb-1"
                    onClick={() => setSelected(app)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-lg">
                          {app.flag}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-navy">{app.name}</div>
                          <div className="text-xs text-gray-400 font-mono">{app.id}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${risk.color}`}>
                          {risk.label}
                        </span>
                        <StatusBadge status={app.status} />
                        <button
                          className="text-navy hover:text-saffron transition-colors"
                          onClick={e => { e.stopPropagation(); setSelected(app); }}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-1 flex gap-4 text-xs text-gray-400 ml-12">
                      <span className="flex items-center gap-1">
                        <Globe className="w-3 h-3" /> {app.nationality}
                      </span>
                      <span className="flex items-center gap-1">
                        <FileText className="w-3 h-3" /> {app.purpose}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {app.submittedAt}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center gap-3 text-left">
              <div className="text-3xl">{selected.flag}</div>
              <div>
                <div className="font-bold text-navy text-lg">{selected.name}</div>
                <div className="text-xs text-gray-400 font-mono">{selected.id}</div>
              </div>
            </div>

            <hr />

            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-3 text-sm text-left">
              {[
                { l: lang === "en" ? "Nationality"  : "राष्ट्रीयता", v: selected.nationality },
                { l: lang === "en" ? "Purpose"      : "उद्देश्य",    v: selected.purpose     },
                { l: lang === "en" ? "Submitted"    : "जमा समय",     v: selected.submittedAt },
                { l: lang === "en" ? "Risk Score"   : "जोखिम स्कोर", v: `${selected.riskScore}/100` },
              ].map(({ l, v }) => (
                <div key={l} className="bg-gray-50 rounded-lg p-3">
                  <div className="text-xs text-gray-400">{l}</div>
                  <div className="font-semibold text-navy mt-0.5">{v}</div>
                </div>
              ))}
            </div>

            {/* Risk bar */}
            <div className="text-left">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>{lang === "en" ? "Risk Assessment" : "जोखिम मूल्यांकन"}</span>
                <span className={RISK_LABEL(selected.riskScore, lang).color.split(" ")[0]}>
                  {RISK_LABEL(selected.riskScore, lang).label}
                </span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all ${
                    selected.riskScore < 20 ? "bg-green-500" :
                    selected.riskScore < 50 ? "bg-amber-500" : "bg-red-500"
                  }`}
                  style={{ width: `${selected.riskScore}%` }}
                />
              </div>
            </div>

            {/* Document placeholders */}
            <div className="text-left">
              <div className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                {lang === "en" ? "Uploaded Documents" : "अपलोड किए दस्तावेज़"}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {["Passport", "Selfie", "Visa"].map(doc => (
                  <div key={doc} className="border border-dashed border-saffron rounded-lg p-3 text-center">
                    <FileText className="w-5 h-5 text-saffron mx-auto mb-1" />
                    <div className="text-[10px] text-gray-500">{doc}</div>
                    <div className="text-[9px] text-green-500 mt-0.5">✓ Uploaded</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            {selected.status === "pending" ? (
              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => updateStatus(selected.id, "rejected")}
                  className="flex-1 flex items-center justify-center gap-2 border-2 border-red-400 text-red-500 rounded-xl py-2.5 text-sm font-semibold hover:bg-red-50 transition-all"
                >
                  <XCircle className="w-4 h-4" />
                  {lang === "en" ? "Reject" : "अस्वीकार"}
                </button>
                <button
                  onClick={() => updateStatus(selected.id, "approved")}
                  className="flex-1 flex items-center justify-center gap-2 bg-green-500 text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-green-600 transition-all animate-shimmer"
                >
                  <CheckCircle className="w-4 h-4" />
                  {lang === "en" ? "Approve" : "स्वीकृत करें"}
                </button>
              </div>
            ) : (
              <div className={`text-center py-3 rounded-xl font-semibold text-sm ${
                selected.status === "approved"
                  ? "bg-green-50 text-green-600"
                  : "bg-red-50 text-red-600"
              }`}>
                {selected.status === "approved"
                  ? (lang === "en" ? "✓ Application Approved" : "✓ आवेदन स्वीकृत")
                  : (lang === "en" ? "✗ Application Rejected" : "✗ आवेदन अस्वीकृत")}
              </div>
            )}

            <button
              onClick={() => setSelected(null)}
              className="w-full text-xs text-gray-400 hover:text-gray-600 transition-colors"
            >
              {lang === "en" ? "Close" : "बंद करें"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

