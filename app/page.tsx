"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Shield, Clock, Globe, ArrowRight, FileText, CheckCircle, Zap } from "lucide-react";

type Lang = "en" | "hi";

const t: Record<string, Record<Lang, string>> = {
  hero:      { en: "Digital Border Management System", hi: "डिजिटल सीमा प्रबंधन प्रणाली" },
  sub:       { en: "Secure, fast and transparent cross-border pre-registration powered by MOSIP", hi: "MOSIP द्वारा संचालित सुरक्षित, तेज़ और पारदर्शी सीमा-पार पूर्व-पंजीकरण" },
  apply:     { en: "Start Pre-Registration", hi: "पूर्व-पंजीकरण शुरू करें" },
  track:     { en: "Track Application", hi: "आवेदन ट्रैक करें" },
  officer:   { en: "Officer Login", hi: "अधिकारी लॉगिन" },
  trackPh:   { en: "Enter your PRID (e.g. PR1234567890)", hi: "अपना PRID दर्ज करें" },
  trackBtn:  { en: "Track", hi: "ट्रैक करें" },
  feat1:     { en: "Instant MOSIP ID", hi: "तत्काल MOSIP आईडी" },
  feat1d:    { en: "Get a pre-registration ID in seconds", hi: "कुछ सेकंड में पूर्व-पंजीकरण आईडी पाएं" },
  feat2:     { en: "Document Upload", hi: "दस्तावेज़ अपलोड" },
  feat2d:    { en: "Passport, selfie and visa — all in one place", hi: "पासपोर्ट, सेल्फी और वीज़ा — एक ही जगह" },
  feat3:     { en: "Real-time Status", hi: "रियल-टाइम स्थिति" },
  feat3d:    { en: "Track your application at any checkpoint", hi: "किसी भी चेकपोस्ट पर आवेदन ट्रैक करें" },
  feat4:     { en: "Multilingual", hi: "बहुभाषी" },
  feat4d:    { en: "Hindi and English support built-in", hi: "हिन्दी और अंग्रेज़ी समर्थन अंतर्निहित" },
  stats1:    { en: "Applications Processed", hi: "आवेदन संसाधित" },
  stats2:    { en: "Avg. Processing Time", hi: "औसत प्रसंस्करण समय" },
  stats3:    { en: "Border Checkpoints", hi: "सीमा चौकियां" },
  ministry:  { en: "Ministry of Home Affairs, Government of India", hi: "गृह मंत्रालय, भारत सरकार" },
  powered:   { en: "Powered by MOSIP — Open Source Identity Platform", hi: "MOSIP द्वारा संचालित" },
};

export default function LandingPage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("en");
  const [prid, setPrid] = useState("");

  const handleTrack = () => {
    if (prid.trim()) router.push(`/status/${prid.trim()}`);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      {/* Top Nav */}
      <header className="bg-navy text-white px-6 py-3 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🇮🇳</span>
          <div className="text-left">
            <div className="text-sm font-bold tracking-wide">
              {lang === "en" ? "Govt. of India" : "भारत सरकार"}
            </div>
            <div className="text-[10px] text-blue-200">{t.ministry[lang]}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/officer"
            className="text-xs text-blue-200 hover:text-white flex items-center gap-1 transition-colors"
          >
            <Shield className="w-3 h-3" />
            {t.officer[lang]}
          </Link>
          <button
            onClick={() => setLang(lang === "en" ? "hi" : "en")}
            className="flex items-center gap-1 text-xs bg-white text-navy px-3 py-1 rounded-full font-medium shadow-sm hover:bg-blue-50 transition-colors"
          >
            <Globe className="w-3 h-3" />
            {lang === "en" ? "हिन्दी" : "English"}
          </button>
        </div>
      </header>

      {/* Tricolor stripe */}
      <div className="flex h-1.5 shadow-sm">
        <div className="flex-1 bg-saffron" />
        <div className="flex-1 bg-white border-y border-gray-200" />
        <div className="flex-1" style={{ backgroundColor: "#138808" }} />
      </div>

      {/* Hero */}
      <section className="bg-navy text-white py-16 px-6 text-center relative overflow-hidden">
        {/* Subtle background pattern */}
        <div className="absolute inset-0 opacity-5 pointer-events-none">
          {Array.from({ length: 20 }).map((_, i) => (
            <div
              key={i}
              className="absolute rounded-full border border-white"
              style={{
                width: `${(i + 1) * 60}px`,
                height: `${(i + 1) * 60}px`,
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
              }}
            />
          ))}
        </div>

        <div className="relative z-10 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-saffron/20 border border-saffron/30 text-saffron text-xs px-4 py-1.5 rounded-full mb-6 font-bold">
            <Zap className="w-3 h-3 animate-pulse" />
            {lang === "en" ? "Powered by MOSIP Identity Platform" : "MOSIP पहचान प्लेटफॉर्म द्वारा संचालित"}
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold leading-tight mb-4">
            {t.hero[lang]}
          </h1>
          <p className="text-blue-200 text-sm sm:text-base max-w-lg mx-auto mb-8">
            {t.sub[lang]}
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/migrant"
              className="bg-saffron text-white px-8 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all animate-shimmer"
            >
              {t.apply[lang]}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              onClick={() => {
                document.getElementById("track-section")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="border border-white/30 text-white px-8 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-white/10 transition-all active:scale-95"
            >
              <Clock className="w-4 h-4" />
              {t.track[lang]}
            </button>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <div className="bg-saffron text-white shadow-md relative z-10">
        <div className="max-w-3xl mx-auto grid grid-cols-3 divide-x divide-orange-400">
          {[
            { value: "1.2M+", label: t.stats1[lang] },
            { value: "< 4 hrs", label: t.stats2[lang] },
            { value: "142", label: t.stats3[lang] },
          ].map(({ value, label }) => (
            <div key={label} className="py-4 text-center">
              <div className="text-xl font-bold tracking-tight">{value}</div>
              <div className="text-[10px] text-orange-100 uppercase tracking-widest font-bold mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Features */}
      <section className="max-w-4xl mx-auto px-4 py-12 grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { icon: Zap,       title: t.feat1[lang], desc: t.feat1d[lang] },
          { icon: FileText,  title: t.feat2[lang], desc: t.feat2d[lang] },
          { icon: Clock,     title: t.feat3[lang], desc: t.feat3d[lang] },
          { icon: Globe,     title: t.feat4[lang], desc: t.feat4d[lang] },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="glass-card rounded-xl p-4 text-center hover:shadow-md hover:-translate-y-1 transition-all duration-300">
            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center mx-auto mb-3">
              <Icon className="w-5 h-5 text-saffron" />
            </div>
            <div className="text-sm font-bold text-navy mb-1">{title}</div>
            <div className="text-[11px] text-gray-400 leading-relaxed font-medium">{desc}</div>
          </div>
        ))}
      </section>

      {/* Track Application */}
      <section id="track-section" className="max-w-lg mx-auto px-4 pb-12 w-full">
        <div className="glass-card rounded-2xl p-6 text-left">
          <h2 className="text-sm font-bold text-navy mb-1 flex items-center gap-2">
            <Clock className="w-4 h-4 text-saffron" />
            {t.track[lang]}
          </h2>
          <p className="text-xs text-gray-400 mb-4">
            {lang === "en"
              ? "Enter the PRID you received after submitting your application"
              : "आवेदन जमा करने के बाद मिला PRID दर्ज करें"}
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={prid}
              onChange={e => setPrid(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleTrack()}
              placeholder={t.trackPh[lang]}
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 font-mono shadow-sm"
            />
            <button
              onClick={handleTrack}
              disabled={!prid.trim()}
              className="bg-saffron text-white px-6 py-2 rounded-lg text-sm font-bold disabled:opacity-40 flex items-center justify-center gap-1 hover:bg-orange-600 transition-colors shadow-sm active:scale-95"
            >
              {t.trackBtn[lang]} <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {/* Quick demo link */}
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={() => router.push("/status/PR1847362910")}
              className="text-[11px] font-bold text-navy underline hover:text-saffron transition-colors"
            >
              {lang === "en" ? "→ Try demo PRID" : "→ डेमो PRID आज़माएं"}
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy text-blue-200 text-center py-6 text-[11px] mt-auto">
        <div className="flex items-center justify-center gap-2 mb-2 font-semibold">
          <CheckCircle className="w-3.5 h-3.5 text-saffron" />
          <span>{t.powered[lang]}</span>
        </div>
        <div className="text-blue-400/80 font-medium">
          {lang === "en"
            ? "© 2025 Ministry of Home Affairs. All rights reserved."
            : "© 2025 गृह मंत्रालय। सर्वाधिकार सुरक्षित।"}
        </div>
      </footer>
    </div>
  );
}


