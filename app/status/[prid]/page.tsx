"use client";

import { supabase } from "@/lib/supabase";
import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
  CheckCircle, Clock, AlertCircle, FileText,
  Globe, ArrowRight, Copy, Shield, Download, Loader2
} from "lucide-react";

type Lang = "en" | "hi";

const STATUS_STEPS = [
  {
    key: "submitted",
    en: "Application Submitted",
    hi: "आवेदन जमा हुआ",
    desc_en: "Your pre-registration has been received",
    desc_hi: "आपका पूर्व-पंजीकरण प्राप्त हो गया है",
  },
  {
    key: "documents",
    en: "Documents Uploaded",
    hi: "दस्तावेज़ अपलोड हुए",
    desc_en: "Passport, selfie and visa are uploaded",
    desc_hi: "पासपोर्ट, सेल्फी और वीज़ा अपलोड हो गए",
  },
  {
    key: "verification",
    en: "Under Verification",
    hi: "सत्यापन जारी है",
    desc_en: "Officer is reviewing your documents",
    desc_hi: "अधिकारी आपके दस्तावेज़ों की समीक्षा कर रहा है",
  },
  {
    key: "approved",
    en: "Approved",
    hi: "स्वीकृत",
    desc_en: "Entry clearance has been granted",
    desc_hi: "प्रवेश की अनुमति दी गई है",
  },
];

export default function StatusPage() {
  const { prid } = useParams<{ prid: string }>();
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("en");
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch(`http://localhost:8000/api/status/${prid}/`);
      const data = await res.json();
      
      if (res.ok && data.response) {
        const currentStatus = data.response.status;
        if (currentStatus === "pending") setStep(3); // Verification
        else if (currentStatus === "approved") setStep(4); // Approved
        else if (currentStatus === "rejected") setStep(-1);
        else setStep(2); // Just submitted
      }
    } catch (err) {
      console.error("Failed to fetch status", err);
    }
    setLoading(false);
  };

  const copyPrid = () => {
    navigator.clipboard.writeText(prid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const statusLabel = step >= 4 ? "Approved" : step === 3 ? "Under Review" : "Processing";
    const content = `
=========================================
      BORDERSETU ACKNOWLEDGMENT
=========================================
Application ID: ${prid}
Status:         ${statusLabel}
Generated On:   ${new Date().toLocaleString()}

This is a system-generated digital entry 
pre-registration slip. Please carry a 
printed copy or digital version to the 
nearest Border Facilitation Center.
=========================================
    MINISTRY OF HOME AFFAIRS, INDIA
=========================================
`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Acknowledgment_${prid}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-saffron animate-spin" />
      </div>
    );
  }

  const statusColor = step >= 4 ? "text-green-600" : step === 3 ? "text-amber-600" : "text-blue-600";
  const statusLabel = step >= 4
    ? (lang === "en" ? "APPROVED" : "स्वीकृत")
    : step === 3
    ? (lang === "en" ? "UNDER REVIEW" : "समीक्षाधीन")
    : step === -1
    ? (lang === "en" ? "REJECTED" : "अस्वीकृत")
    : (lang === "en" ? "PROCESSING" : "प्रसंस्करण");

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Nav */}
      <header className="glass-nav text-white px-6 py-3 flex items-center justify-between shadow sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <span className="text-lg">🇮🇳</span>
          <div>
            <div className="text-sm font-bold">
              {lang === "en" ? "Application Status" : "आवेदन स्थिति"}
            </div>
            <div className="text-[10px] text-blue-200">Digital Border Management System</div>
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

      <main className="max-w-xl mx-auto px-4 py-8 space-y-5">

        {/* PRID Card */}
        <div className="glass-card rounded-2xl p-5 border-l-4 border-saffron relative overflow-hidden text-left">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
              {lang === "en" ? "Pre-Registration ID" : "पूर्व-पंजीकरण आईडी"}
            </span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full bg-opacity-10 ${statusColor} bg-current`}
              style={{ backgroundColor: step >= 4 ? "#dcfce7" : step === 3 ? "#fef3c7" : step === -1 ? "#fee2e2" : "#dbeafe" }}>
              {statusLabel}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xl font-mono font-bold text-navy tracking-wider">{prid}</span>
            <button onClick={copyPrid} className="text-gray-400 hover:text-saffron transition-colors">
              {copied ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[11px] text-gray-400 mt-1">
            {lang === "en"
              ? "Save this ID to track your application at any border checkpoint"
              : "किसी भी सीमा चौकी पर आवेदन ट्रैक करने के लिए यह ID सहेजें"}
          </p>
          
          <button 
            onClick={handleDownload}
            className="mt-4 w-full bg-navy text-white py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 hover:bg-blue-900 transition-colors animate-shimmer"
          >
            <Download className="w-3 h-3" />
            {lang === "en" ? "Download Acknowledgment" : "पावती डाउनलोड करें"}
          </button>
        </div>

        {/* Progress Timeline */}
        <div className="glass-card rounded-2xl p-5 text-left">
          <h2 className="text-sm font-semibold text-navy mb-5 flex items-center gap-2">
            <FileText className="w-4 h-4 text-saffron" />
            {lang === "en" ? "Application Progress" : "आवेदन प्रगति"}
          </h2>

          <div className="relative">
            {/* Vertical line */}
            <div className="absolute left-5 top-5 bottom-5 w-0.5 bg-gray-200" />

            <div className="space-y-6">
              {STATUS_STEPS.map((s, i) => {
                const stepNum = i + 1;
                const done    = step > stepNum || (step === 4 && stepNum === 4);
                const active  = step === stepNum && step !== 4;

                return (
                  <div key={s.key} className="flex gap-4 items-start relative">
                    {/* Icon */}
                    <div className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center border-2 flex-shrink-0
                      ${done   ? "bg-green-500 border-green-500" :
                        active ? "bg-saffron border-saffron animate-pulse" :
                                 "bg-white border-gray-200"}`}>
                      {done ? (
                        <CheckCircle className="w-5 h-5 text-white" />
                      ) : active ? (
                        <Clock className="w-5 h-5 text-white" />
                      ) : (
                        <span className="text-xs text-gray-400 font-bold">{stepNum}</span>
                      )}
                    </div>

                    {/* Text */}
                    <div className="pt-1.5">
                      <div className={`text-sm font-semibold ${done ? "text-green-600" : active ? "text-saffron" : "text-gray-400"}`}>
                        {lang === "en" ? s.en : s.hi}
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5">
                        {lang === "en" ? s.desc_en : s.desc_hi}
                      </div>
                      {active && (
                        <div className="mt-2 flex gap-1">
                          {[1, 2, 3].map(d => (
                            <div
                              key={d}
                              className="w-1.5 h-1.5 rounded-full bg-saffron animate-bounce"
                              style={{ animationDelay: `${d * 0.15}s` }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex gap-3 text-left">
          <AlertCircle className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-blue-700 leading-relaxed">
            {step >= 4 
              ? (lang === "en" ? "Your application is approved! You can move to the checkpoint." : "आपका आवेदन स्वीकृत है! आप चेकपॉइंट पर जा सकते हैं।")
              : step === -1
              ? (lang === "en" ? "Your application was rejected. Please contact the help desk." : "आपका आवेदन अस्वीकृत कर दिया गया। कृपया सहायता डेस्क से संपर्क करें।")
              : (lang === "en" 
                ? "Your application is currently under officer review. Average processing time is 2–4 hours. You will be notified once approved."
                : "आपका आवेदन वर्तमान में अधिकारी की समीक्षा में है। औसत प्रसंस्करण समय 2-4 घंटे है। स्वीकृत होने पर आपको सूचित किया जाएगा।")
            }
          </p>
        </div>

        {/* Approved Banner */}
        {step >= 4 && (
          <div className="bg-green-50 border-2 border-green-400 rounded-2xl p-5 text-center animate-bounce-once">
            <div className="text-4xl mb-2">🎉</div>
            <div className="text-green-700 font-bold text-lg">
              {lang === "en" ? "Entry Approved!" : "प्रवेश स्वीकृत!"}
            </div>
            <div className="text-green-600 text-sm mt-1">
              {lang === "en"
                ? "Please proceed to the border checkpoint and show your PRID"
                : "कृपया सीमा चौकी पर जाएं और अपना PRID दिखाएं"}
            </div>
            <div className="mt-3 font-mono text-lg font-bold text-green-800 bg-green-100 rounded-xl py-2 px-4 inline-block">
              {prid}
            </div>
          </div>
        )}

        {/* Security badge */}
        <div className="flex items-center justify-center gap-2 text-xs text-gray-400 pb-2">
          <Shield className="w-3.5 h-3.5" />
          {lang === "en" ? "Powered by MOSIP — Open Source Identity Platform" : "MOSIP द्वारा संचालित"}
        </div>

        {/* Dev shortcut */}
        <div className="text-center">
          <button
            onClick={() => router.push("/officer")}
            className="text-xs text-navy underline flex items-center gap-1 mx-auto hover:text-saffron"
          >
            {lang === "en" ? "Go to Officer Dashboard" : "अधिकारी डैशबोर्ड पर जाएं"}
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </main>
    </div>
  );
}


