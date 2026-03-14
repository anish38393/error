"use client";

import React, { useEffect, useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, User, Globe, FileText, Calendar, Phone, Mail } from 'lucide-react';

export default function ScanPage({ params }: { params: { qrToken: string } }) {
  const { qrToken } = params;
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [errorType, setErrorType] = useState<'not_found' | 'not_approved' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const fetchScan = async () => {
      try {
        const res = await fetch(`http://localhost:8000/api/scan/${qrToken}/`);
        const json = await res.json();
        
        if (res.ok) {
          setData(json);
        } else if (res.status === 404) {
          setErrorType('not_found');
          setErrorMsg(json.detail || 'Invalid QR code.');
        } else if (res.status === 403) {
          setErrorType('not_approved');
          setErrorMsg(json.detail || 'Entry not approved.');
          setData(json);
        } else {
          setErrorType('not_found');
          setErrorMsg('Unexpected error connecting to server.');
        }
      } catch (err) {
        setErrorType('not_found');
        setErrorMsg('Could not connect to the border server.');
      } finally {
        setLoading(false);
      }
    };
    if (qrToken) fetchScan();
  }, [qrToken]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-navy"></div>
      </div>
    );
  }

  // --- ERROR STATES ---
  if (errorType === 'not_found') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center border-t-4 border-red-500">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Invalid QR Code</h2>
          <p className="text-red-600 font-medium mb-4">{errorMsg}</p>
          <div className="text-sm text-gray-500 bg-gray-50 rounded-lg p-4">
            This QR code is not recognized by the system. It may be expired, already used, or invalid. Contact the duty officer immediately.
          </div>
        </div>
      </div>
    );
  }

  if (errorType === 'not_approved') {
    const isDenied = data?.status === 'rejected';
    const colorClass = isDenied ? 'text-red-500 border-red-500' : 'text-amber-500 border-amber-500';
    const bgClass = isDenied ? 'bg-red-50' : 'bg-amber-50';
    
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className={`bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center border-t-4 ${colorClass}`}>
          <AlertTriangle className={`w-16 h-16 mx-auto mb-4 ${colorClass.split(' ')[0]}`} />
          <h2 className={`text-2xl font-bold mb-2 ${colorClass.split(' ')[0]}`}>Entry Not Approved</h2>
          <div className={`inline-block px-4 py-1 rounded-full font-bold text-sm mb-4 uppercase ${bgClass} ${colorClass.split(' ')[0]}`}>
            STATUS: {data?.status || 'UNKNOWN'}
          </div>
          <p className="font-medium text-gray-700 mb-4">{errorMsg}</p>
          <div className="text-sm text-gray-800 bg-gray-100 rounded-lg p-4 font-semibold">
            This traveler has NOT been cleared. Do not allow passage.
          </div>
        </div>
      </div>
    );
  }

  // --- SUCCESS STATE ---
  const { traveler, entry } = data;
  const initials = traveler.full_name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();

  const getRiskColor = (score: number) => {
    if (score < 20) return "text-green-600 bg-green-50 border-green-200";
    if (score < 50) return "text-amber-600 bg-amber-50 border-amber-200";
    return "text-red-600 bg-red-50 border-red-200";
  };

  return (
    <div className="min-h-screen bg-gray-100 py-10 px-4">
      <div className="max-w-xl mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden">
        
        {/* Success Banner */}
        <div className="bg-green-500 px-6 py-8 text-center text-white">
          <CheckCircle className="w-16 h-16 mx-auto mb-3 text-white" />
          <h1 className="text-3xl font-bold m-0 tracking-tight">Entry Verified</h1>
          <p className="text-green-100 mt-2 font-medium">This traveler has been officially approved</p>
        </div>

        <div className="p-6 sm:p-8">
          {/* Header Profile */}
          <div className="flex items-center gap-5 border-b border-gray-100 pb-6 mb-6">
            <div className="w-20 h-20 rounded-full bg-blue-100 border-4 border-blue-50 flex items-center justify-center text-2xl font-bold text-blue-600 flex-shrink-0">
              {initials}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{traveler.full_name}</h2>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
                  <Globe className="w-3 h-3" /> {traveler.nationality}
                </span>
                <span className={`inline-flex text-xs font-semibold px-2.5 py-1 rounded-md border ${getRiskColor(entry.risk_score)}`}>
                  Risk Score: {entry.risk_score}/100
                </span>
              </div>
            </div>
          </div>

          {/* Details Sections */}
          <div className="space-y-6">
            
            {/* Traveler Info */}
            <section>
              <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <User className="w-4 h-4" /> Traveler Information
              </h3>
              <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                <div className="flex justify-between items-center text-sm border-b border-gray-200 pb-2">
                  <span className="text-gray-500 font-medium pt-1">Date of Birth</span>
                  <span className="font-semibold text-gray-900">{traveler.date_of_birth}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Purpose</span>
                  <span className="font-semibold text-gray-900">{traveler.purpose_of_entry}</span>
                </div>
              </div>
            </section>

            {/* Application Info */}
            <section>
              <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4" /> Application Details
              </h3>
              <div className="bg-blue-50/50 rounded-xl p-4 space-y-3 border border-blue-100/50">
                <div className="flex justify-between items-center text-sm border-b border-blue-100 pb-2">
                  <span className="text-gray-500 font-medium pt-1">Application ID (PRID)</span>
                  <span className="font-mono font-bold text-navy">{entry.id}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Approved On</span>
                  <span className="font-semibold text-gray-900">
                    {entry.approved_at ? new Date(entry.approved_at).toLocaleString() : 'N/A'}
                  </span>
                </div>
              </div>
            </section>

          </div>

          <div className="mt-10 text-center">
            <span className="inline-block bg-green-100 text-green-700 border-2 border-green-500 px-8 py-3 rounded-full font-black tracking-widest uppercase shadow-sm">
              Cleared for Entry
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 text-center border-t border-gray-100">
          <p className="text-xs text-gray-400 font-medium">
            Antigravity Border Management System — Authorized Personnel Only
          </p>
        </div>
      </div>
    </div>
  );
}
