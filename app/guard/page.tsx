"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  CheckCircle, XCircle, AlertTriangle, Camera, CameraOff,
  Globe, FileText, User, Clock, QrCode, Shield, History,
  ChevronRight, Loader2, Search, RotateCcw, BadgeCheck
} from "lucide-react";

type Lang = "en" | "hi";
type ScanStatus = "approved" | "rejected" | "pending" | "invalid";

interface TravelerData {
  status: string;
  qr_token: string;
  approved_at: string | null;
  traveler: {
    full_name: string;
    nationality: string;
    date_of_birth: string;
    purpose_of_entry: string;
  };
  entry: {
    id: string;
    risk_score: number;
  };
}

interface ScanRecord {
  id: string;
  token: string;
  timestamp: Date;
  status: ScanStatus;
  name?: string;
  nationality?: string;
}

const BACKEND = "http://localhost:8000";

const getRiskConfig = (score: number) => {
  if (score < 20) return { label: "Low Risk",    color: "text-green-600", bg: "bg-green-50",  border: "border-green-200" };
  if (score < 50) return { label: "Medium Risk", color: "text-amber-600", bg: "bg-amber-50",  border: "border-amber-200" };
  return              { label: "High Risk",   color: "text-red-600",   bg: "bg-red-50",    border: "border-red-200"   };
};

const getFlag = (nationality: string) => {
  const flags: Record<string, string> = {
    Bangladesh: "🇧🇩", Myanmar: "🇲🇲", Nepal: "🇳🇵",
    Pakistan: "🇵🇰", "Sri Lanka": "🇱🇰", Afghanistan: "🇦🇫",
    India: "🇮🇳", China: "🇨🇳", USA: "🇺🇸",
  };
  return flags[nationality] || "🌐";
};

export default function GuardPage() {
  const [lang, setLang] = useState<Lang>("en");
  const [scanning, setScanning] = useState(false);
  const [scannerLoading, setScannerLoading] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TravelerData | null>(null);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{ type: ScanStatus; msg: string } | null>(null);
  const [history, setHistory] = useState<ScanRecord[]>([]);
  const qrScannerRef = useRef<any>(null);
  const scannerDivRef = useRef<HTMLDivElement>(null);
  const scannerTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasScannedRef = useRef(false);

  const t = {
    title:       lang === "en" ? "Guard Verification Dashboard"    : "गार्ड सत्यापन डैशबोर्ड",
    subtitle:    lang === "en" ? "Border Security — Scan QR to Verify Entry" : "सीमा सुरक्षा — प्रवेश सत्यापित करें",
    startCamera: lang === "en" ? "Start Camera Scan"               : "कैमरा स्कैन शुरू करें",
    stopCamera:  lang === "en" ? "Stop Camera"                     : "कैमरा बंद करें",
    manualEntry: lang === "en" ? "Manual Token Entry"              : "मैनुअल टोकन प्रविष्टि",
    placeholder: lang === "en" ? "Paste QR token (UUID)..."        : "क्यूआर टोकन यहाँ पेस्ट करें...",
    verify:      lang === "en" ? "Verify"                          : "सत्यापित करें",
    scanAgain:   lang === "en" ? "Scan Another"                    : "दूसरा स्कैन करें",
    history:     lang === "en" ? "Scan History"                    : "स्कैन इतिहास",
    cleared:     lang === "en" ? "✓ CLEARED FOR ENTRY"             : "✓ प्रवेश की अनुमति",
    denied:      lang === "en" ? "✗ ENTRY DENIED"                  : "✗ प्रवेश अस्वीकृत",
    scanning:    lang === "en" ? "Scanning..."                     : "स्कैन हो रहा है...",
    noHistory:   lang === "en" ? "No scans yet this session"       : "इस सत्र में कोई स्कैन नहीं",
    camError:    lang === "en" ? "Camera Error"                    : "कैमरा त्रुटि",
    camRetry:    lang === "en" ? "Try Again"                       : "पुनः प्रयास करें",
    camLoading:  lang === "en" ? "Initializing Camera..."           : "कैमरा शुरू हो रहा है...",
  };

  // ── Fetch traveler by QR token ──────────────────────────────────────────
  const fetchTraveler = useCallback(async (token: string) => {
    if (!token.trim()) return;
    setLoading(true);
    setResult(null);
    setErrorState(null);

    const cleanToken = token.trim();
    try {
      const res = await fetch(`${BACKEND}/api/scan/${cleanToken}/`);
      const json = await res.json();

      if (res.ok) {
        setResult(json);
        addHistory(cleanToken, "approved", json.traveler?.full_name, json.traveler?.nationality);
      } else if (res.status === 403) {
        const scanStatus: ScanStatus = json.status === "rejected" ? "rejected" : "pending";
        setErrorState({ type: scanStatus, msg: json.detail || "Entry not approved." });
        addHistory(cleanToken, scanStatus);
      } else {
        setErrorState({ type: "invalid", msg: json.detail || "Invalid QR code." });
        addHistory(cleanToken, "invalid");
      }
    } catch {
      setErrorState({ type: "invalid", msg: "Could not connect to border server." });
    } finally {
      setLoading(false);
    }
  }, []);

  const addHistory = (token: string, status: ScanStatus, name?: string, nationality?: string) => {
    setHistory(prev => [
      { id: Date.now().toString(), token: token.slice(0, 8) + "…", timestamp: new Date(), status, name, nationality },
      ...prev.slice(0, 9),
    ]);
  };

  const stopScanner = useCallback(async () => {
    console.log("Stopping scanner...");
    if (scannerTimeoutRef.current) {
      clearTimeout(scannerTimeoutRef.current);
      scannerTimeoutRef.current = null;
    }
    if (qrScannerRef.current) {
      try { await qrScannerRef.current.stop(); } catch (err) { console.warn("Scanner stop err:", err); }
      try { qrScannerRef.current.clear(); } catch (err) { console.warn("Scanner clear err:", err); }
      qrScannerRef.current = null;
    }
    setScanning(false);
    setScannerLoading(false);
  }, []);

  // ── Camera QR Scanner ───────────────────────────────────────────────────
  const startScanner = useCallback(async () => {
    console.log("Starting scanner sequence...");
    setScannerLoading(true);
    setScannerError(null);
    setScanning(true);

    if (scannerTimeoutRef.current) clearTimeout(scannerTimeoutRef.current);

    // 1. Context check
    if (typeof window !== "undefined" && !window.isSecureContext && window.location.hostname !== "localhost") {
      setScannerError(lang === "en" ? "HTTPS required for camera" : "HTTPS आवश्यक है");
      setScannerLoading(false); setScanning(false); return;
    }

    const { Html5Qrcode } = await import("html5-qrcode");
    
    // 2. Safety timeout - if any part of this hangs, we bail
    const timeoutId = setTimeout(() => {
      console.warn("Scanner initialization HANG detected");
      setScannerLoading(loading => {
        if (loading) {
          setScannerError(lang === "en" 
            ? "Camera is taking too long. Please check if another app is using it, or use Manual Entry below." 
            : "कैमरा शुरू होने में बहुत समय लग रहा है। कृपया मैन्युअल प्रविष्टि का उपयोग करें।");
          return false;
        }
        return loading;
      });
    }, 8500);
    scannerTimeoutRef.current = timeoutId;

    if (!scannerDivRef.current) return;
    
    // Cleanup previous if exists
    if (qrScannerRef.current) {
      try { await qrScannerRef.current.stop(); } catch(e) {}
    }

    const scanner = new Html5Qrcode("qr-reader", { verbose: false });
    qrScannerRef.current = scanner;

    try {
      console.log("Fetching devices...");
      const devices = await Html5Qrcode.getCameras();
      
      if (!devices || devices.length === 0) {
        clearTimeout(timeoutId);
        throw { name: "NotFoundError" };
      }

      // Preference for back camera
      const camera = devices.find(d => /back|rear|environment/i.test(d.label)) || devices[0];
      console.log("Selected camera:", camera.label);

      await scanner.start(
        camera.id,
        { 
          fps: 10, 
          qrbox: { width: 250, height: 250 } 
          // Removed aspectRatio to prevent some hardware hangs
        },
        (decodedText: string) => {
          if (hasScannedRef.current) return;
          hasScannedRef.current = true;
          const uuidMatch = decodedText.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
          stopScanner();
          fetchTraveler(uuidMatch ? uuidMatch[0] : decodedText);
        },
        () => {}
      );
      
      console.log("Scanner active");
      clearTimeout(timeoutId);
      setScannerLoading(false);
    } catch (err: any) {
      clearTimeout(timeoutId);
      console.error("Scanner startup failed:", err);
      setScanning(false);
      setScannerLoading(false);
      
      const msg = err?.toString() || "";
      if (msg.includes("NotAllowed") || err?.name === "NotAllowedError") {
        setScannerError(lang === "en" ? "Camera permission denied" : "अनुमति अस्वीकृत");
      } else if (msg.includes("NotFound") || err?.name === "NotFoundError") {
        setScannerError(lang === "en" ? "No camera found" : "कोई कैमरा नहीं मिला");
      } else {
        setScannerError(lang === "en" ? "Hardware error: Camera already in use or disabled." : "हार्डवेयर त्रुटि: कैमरा उपयोग में है।");
      }
    }
  }, [fetchTraveler, lang, stopScanner]); // Removed 'scanning' as it was circular


  useEffect(() => {
    return () => { stopScanner(); };
  }, [stopScanner]);

  const reset = () => {
    setResult(null);
    setErrorState(null);
    setScannerError(null);
    setManualToken("");
    hasScannedRef.current = false;
    if (scanning) stopScanner();
  };

  // ── Render helpers ──────────────────────────────────────────────────────
  const StatusHistoryBadge = ({ status }: { status: ScanStatus }) => {
    const cfg = {
      approved: { cls: "bg-green-100 text-green-700", icon: CheckCircle },
      rejected: { cls: "bg-red-100 text-red-700",     icon: XCircle    },
      pending:  { cls: "bg-amber-100 text-amber-700", icon: Clock      },
      invalid:  { cls: "bg-gray-100 text-gray-500",   icon: XCircle    },
    }[status];
    const Icon = cfg.icon;
    return (
      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${cfg.cls}`}>
        <Icon className="w-3 h-3" /> {status.toUpperCase()}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Nav ─────────────────────────────────────────────── */}
      <header className="glass-nav text-white px-6 py-3 flex items-center justify-between shadow sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-saffron/20 flex items-center justify-center">
            <Shield className="w-5 h-5 text-saffron" />
          </div>
          <div className="text-left">
            <div className="text-sm font-bold">{t.title}</div>
            <div className="text-[10px] text-blue-200">{t.subtitle}</div>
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

      {/* Tricolour stripe */}
      <div className="flex h-1">
        <div className="flex-1 bg-saffron" />
        <div className="flex-1 bg-white border-y border-gray-200" />
        <div className="flex-1" style={{ backgroundColor: "#138808" }} />
      </div>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

          {/* ── Left panel: Scanner ─────────────────────────── */}
          <div className="lg:col-span-3 space-y-4">

            {/* Camera scanner card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                <Camera className="w-4 h-4 text-navy" />
                <span className="font-semibold text-navy text-sm">
                  {lang === "en" ? "Camera QR Scanner" : "कैमरा क्यूआर स्कैनर"}
                </span>
              </div>

              {/* QR viewfinder */}
              <div className="p-4">
                <div className="relative">
                  <div
                    id="qr-reader"
                    ref={scannerDivRef}
                    className={`w-full rounded-xl overflow-hidden bg-gray-900 transition-all ${scanning && !scannerError ? "block" : "hidden"}`}
                    style={{ minHeight: 280 }}
                  />
                  
                  {scannerLoading && !scannerError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/80 rounded-xl z-10 text-white gap-3">
                      <Loader2 className="w-10 h-10 animate-spin text-saffron" />
                      <p className="text-sm font-medium">{t.camLoading}</p>
                      <button 
                         onClick={() => { stopScanner(); document.getElementById('manual-input')?.focus(); }}
                         className="mt-4 text-xs font-bold text-saffron/80 underline"
                      >
                         {lang === "en" ? "Can't start camera? Use Manual Entry" : "कैमरा शुरू नहीं हुआ? मैन्युअल दर्ज करें"}
                      </button>
                    </div>
                  )}

                  {scannerError && (
                    <div className="flex flex-col items-center justify-center py-10 px-6 bg-red-50 rounded-xl border border-red-100 gap-3">
                      <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                        <CameraOff className="w-6 h-6 text-red-600" />
                      </div>
                      <div className="text-center">
                        <div className="font-bold text-red-800 text-sm mb-1">{t.camError}</div>
                        <p className="text-xs text-red-600 leading-relaxed">{scannerError}</p>
                      </div>
                      <button 
                        onClick={startScanner}
                        className="mt-2 text-xs font-bold text-red-700 underline flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> {t.camRetry}
                      </button>
                      <div className="mt-2 text-[10px] text-gray-400">
                        {lang === "en" ? "Tip: You can also use manual entry below" : "सुझाव: आप नीचे मैनुअल प्रविष्टि का भी उपयोग कर सकते हैं"}
                      </div>
                    </div>
                  )}

                  {!scanning && !scannerError && (
                    <div className="flex flex-col items-center justify-center py-10 gap-4 bg-gray-50 rounded-xl">
                      <div className="w-20 h-20 rounded-2xl bg-blue-50 flex items-center justify-center">
                        <QrCode className="w-10 h-10 text-navy opacity-50" />
                      </div>
                      <p className="text-sm text-gray-400 text-center max-w-xs px-4">
                        {lang === "en"
                          ? "Point the camera at the traveler's QR code from their approval email"
                          : "यात्री के अनुमोदन ईमेल से क्यूआर कोड पर कैमरा इंगित करें"}
                      </p>
                    </div>
                  )}
                </div>

                <button
                  onClick={scanning ? stopScanner : startScanner}
                  disabled={scannerLoading}
                  className={`mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    scanning
                      ? "bg-red-50 text-red-600 border border-red-200 hover:bg-red-100"
                      : "bg-navy text-white hover:bg-blue-800 animate-shimmer"
                  } ${scannerLoading ? "opacity-70 cursor-not-allowed" : ""}`}
                >
                  {scannerLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> {t.camLoading}</>
                  ) : scanning ? (
                    <><CameraOff className="w-4 h-4" /> {t.stopCamera}</>
                  ) : (
                    <><Camera className="w-4 h-4" /> {t.startCamera}</>
                  )}
                </button>
              </div>
            </div>

            {/* Manual token entry card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-2 mb-3">
                <Search className="w-4 h-4 text-navy" />
                <span className="font-semibold text-navy text-sm">{t.manualEntry}</span>
              </div>
              <form
                onSubmit={(e) => { e.preventDefault(); fetchTraveler(manualToken); }}
                className="flex gap-2"
              >
                <input
                  id="manual-input"
                  type="text"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder={t.placeholder}
                  className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono"
                />
                <button
                  type="submit"
                  disabled={!manualToken.trim() || loading}
                  className="bg-saffron text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-orange-500 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ChevronRight className="w-4 h-4" />}
                  {t.verify}
                </button>
              </form>
            </div>
          </div>

          {/* ── Right panel: History ────────────────────────── */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden h-full">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                <History className="w-4 h-4 text-navy" />
                <span className="font-semibold text-navy text-sm">{t.history}</span>
                {history.length > 0 && (
                  <span className="ml-auto text-xs font-bold bg-navy text-white px-2 py-0.5 rounded-full">
                    {history.length}
                  </span>
                )}
              </div>
              <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
                {history.length === 0 ? (
                  <div className="flex flex-col items-center py-10 text-gray-300 gap-2">
                    <History className="w-8 h-8" />
                    <p className="text-xs">{t.noHistory}</p>
                  </div>
                ) : (
                  history.map((item) => (
                    <div key={item.id} className="px-4 py-3 flex items-start gap-3 hover:bg-gray-50 transition-colors">
                      <div className="text-xl mt-0.5">{item.nationality ? getFlag(item.nationality) : "🔍"}</div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-navy truncate">
                          {item.name || item.token}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">{item.token}</div>
                        <div className="text-[10px] text-gray-400 mt-0.5">
                          {item.timestamp.toLocaleTimeString()}
                        </div>
                      </div>
                      <StatusHistoryBadge status={item.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── Result Section ────────────────────────────────── */}
        {(loading || result || errorState) && (
          <div className="bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden">

            {/* Loading state */}
            {loading && (
              <div className="flex flex-col items-center py-14 gap-3">
                <Loader2 className="w-10 h-10 text-navy animate-spin" />
                <p className="text-sm text-gray-500 font-medium">{t.scanning}</p>
              </div>
            )}

            {/* Error: invalid QR */}
            {!loading && errorState?.type === "invalid" && (
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <XCircle className="w-9 h-9 text-red-500" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">
                  {lang === "en" ? "Invalid QR Code" : "अमान्य क्यूआर कोड"}
                </h2>
                <p className="text-sm text-red-600 mb-4">{errorState.msg}</p>
                <div className="text-sm text-gray-500 bg-gray-50 rounded-xl p-4 mb-5">
                  {lang === "en"
                    ? "This QR code is not recognised by the system. It may be expired, tampered with, or invalid. Contact the duty officer."
                    : "यह क्यूआर कोड सिस्टम द्वारा पहचाना नहीं गया। ड्यूटी अधिकारी से संपर्क करें।"}
                </div>
                <button onClick={reset} className="btn-navy gap-2">
                  <RotateCcw className="w-4 h-4" />
                  {t.scanAgain}
                </button>
              </div>
            )}

            {/* Error: not approved */}
            {!loading && errorState && errorState.type !== "invalid" && (
              <div className="p-6 text-center">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                  errorState.type === "rejected" ? "bg-red-50" : "bg-amber-50"
                }`}>
                  <AlertTriangle className={`w-9 h-9 ${
                    errorState.type === "rejected" ? "text-red-500" : "text-amber-500"
                  }`} />
                </div>
                <h2 className={`text-xl font-bold mb-2 ${
                  errorState.type === "rejected" ? "text-red-600" : "text-amber-600"
                }`}>
                  {lang === "en" ? "Entry Not Approved" : "प्रवेश अस्वीकृत"}
                </h2>
                <div className={`inline-block px-4 py-1 rounded-full font-bold text-sm mb-4 uppercase ${
                  errorState.type === "rejected"
                    ? "bg-red-50 text-red-600"
                    : "bg-amber-50 text-amber-600"
                }`}>
                  STATUS: {errorState.type.toUpperCase()}
                </div>
                <p className="text-sm text-gray-700 mb-4">{errorState.msg}</p>
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 font-semibold text-sm text-red-700">
                  {lang === "en"
                    ? "⛔ Do NOT allow this traveler to pass. Alert duty officer immediately."
                    : "⛔ इस यात्री को जाने न दें। तुरंत ड्यूटी अधिकारी को सूचित करें।"}
                </div>
                <button onClick={reset} className="btn-navy gap-2">
                  <RotateCcw className="w-4 h-4" />
                  {t.scanAgain}
                </button>
              </div>
            )}

            {/* Success: approved */}
            {!loading && result && (
              <>
                {/* Approved banner */}
                <div className="bg-gradient-to-r from-green-600 to-green-500 px-6 py-6 text-center text-white">
                  <BadgeCheck className="w-14 h-14 mx-auto mb-2" />
                  <h1 className="text-2xl font-black tracking-tight">{t.cleared}</h1>
                  <p className="text-green-100 text-sm mt-1">
                    {lang === "en" ? "This traveler has been officially approved for entry" : "इस यात्री को आधिकारिक रूप से अनुमोदित किया गया है"}
                  </p>
                </div>

                <div className="p-6 space-y-5">
                  {/* Profile row */}
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-blue-100 border-4 border-blue-50 flex items-center justify-center text-xl font-bold text-blue-600 flex-shrink-0">
                      {result.traveler.full_name?.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">{result.traveler.full_name}</h2>
                      <div className="flex flex-wrap gap-2 mt-1">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
                          <Globe className="w-3 h-3" />
                          {getFlag(result.traveler.nationality)} {result.traveler.nationality}
                        </span>
                        {(() => {
                          const r = getRiskConfig(result.entry.risk_score);
                          return (
                            <span className={`inline-flex text-xs font-semibold px-2.5 py-1 rounded-md border ${r.color} ${r.bg} ${r.border}`}>
                              Risk: {result.entry.risk_score}/100 — {r.label}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Detail grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { icon: User,     label: lang === "en" ? "Date of Birth"  : "जन्म तिथि",    value: result.traveler.date_of_birth },
                      { icon: FileText, label: lang === "en" ? "Purpose"        : "उद्देश्य",      value: result.traveler.purpose_of_entry },
                      { icon: FileText, label: lang === "en" ? "Application ID" : "आवेदन आईडी",   value: result.entry.id },
                      { icon: Clock,    label: lang === "en" ? "Approved At"    : "अनुमोदित समय",  value: result.approved_at ? new Date(result.approved_at).toLocaleString() : "N/A" },
                    ].map(({ icon: Icon, label, value }) => (
                      <div key={label} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                        <div className="flex items-center gap-1 text-[10px] text-gray-400 uppercase tracking-wider mb-1">
                          <Icon className="w-3 h-3" /> {label}
                        </div>
                        <div className="font-semibold text-navy text-xs break-all">{value}</div>
                      </div>
                    ))}
                  </div>

                  {/* Risk bar */}
                  <div>
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                      <span>{lang === "en" ? "Risk Assessment" : "जोखिम मूल्यांकन"}</span>
                      <span className={getRiskConfig(result.entry.risk_score).color}>
                        {getRiskConfig(result.entry.risk_score).label}
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2.5">
                      <div
                        className={`h-2.5 rounded-full transition-all ${
                          result.entry.risk_score < 20 ? "bg-green-500" :
                          result.entry.risk_score < 50 ? "bg-amber-500" : "bg-red-500"
                        }`}
                        style={{ width: `${result.entry.risk_score}%` }}
                      />
                    </div>
                  </div>

                  {/* Action row */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <div className="flex-1 flex items-center justify-center gap-2 bg-green-50 border-2 border-green-400 rounded-xl py-3 font-black text-green-700 tracking-widest text-sm uppercase">
                      <CheckCircle className="w-5 h-5" /> {t.cleared}
                    </div>
                    <button
                      onClick={reset}
                      className="flex items-center justify-center gap-2 border-2 border-gray-200 text-gray-600 rounded-xl py-3 px-5 text-sm font-semibold hover:bg-gray-50 transition-all"
                    >
                      <RotateCcw className="w-4 h-4" />
                      {t.scanAgain}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="text-center py-6 text-xs text-gray-400">
        BorderSetu Guard Portal — Authorized Personnel Only
      </footer>
    </div>
  );
}
