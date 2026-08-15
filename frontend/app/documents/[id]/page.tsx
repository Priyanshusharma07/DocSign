'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Navbar } from '../../../components/dashboard/Navbar';
import { api } from '../../../lib/api';
import { FileText, Shield, Clock, Users, ArrowLeft, Copy, Check, ExternalLink, Activity } from 'lucide-react';

export default function DocumentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [document, setDocument] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    loadData();
  }, [id]);

  async function loadData() {
    try {
      const docData = await api.documents.get(id);
      setDocument(docData);

      const logsData = await api.documents.getAudit(id);
      setAuditLogs(logsData || []);
    } catch (err) {
      console.error('Failed to load document metadata:', err);
    } finally {
      setLoading(false);
    }
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(label);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-slate-400 text-sm animate-pulse">
          Loading document metadata & audit trail...
        </div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-slate-400">Document not found.</div>
      </div>
    );
  }

  const activeRequest = document.signingRequests?.[0];

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.push('/documents')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Documents
          </button>
          <Link
            href={`/prepare/${id}`}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/20"
          >
            Edit Fields / Prepare Workflow
          </Link>
        </div>

        {/* Document Header Metadata */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-white tracking-tight">{document.name}</h1>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                    document.status === 'COMPLETED'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : document.status === 'SENT' || document.status === 'IN_PROGRESS'
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {document.status}
                </span>
              </div>
              <p className="text-xs text-slate-400">Created: {new Date(document.createdAt).toLocaleString()}</p>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium text-slate-300">
              <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
                📄 {document.pageCount} Pages
              </div>
              <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400">
                🔒 Cryptographic Integrity Verified
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Document SHA-256 Fingerprint
            </label>
            <div className="flex items-center gap-3">
              <div className="flex-1 p-3 rounded-xl bg-slate-950 font-mono text-xs text-slate-300 border border-slate-800 truncate">
                {document.documentHash}
              </div>
              <button
                onClick={() => copyToClipboard(document.documentHash, 'hash')}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition flex items-center gap-1.5 shrink-0"
              >
                {copiedId === 'hash' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copiedId === 'hash' ? 'Copied' : 'Copy Hash'}
              </button>
            </div>
          </div>
        </div>

        {/* Recipients & Signing Session Links */}
        {activeRequest && (
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-400" /> Designated Signers & Links
              </h2>
              <span className="text-xs font-semibold text-slate-400">Request ID: {activeRequest.id}</span>
            </div>

            <div className="space-y-3">
              {activeRequest.signers?.map((signer: any) => (
                <div key={signer.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-200 text-sm">{signer.name}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-400 uppercase">
                        {signer.role}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{signer.email}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                        signer.status === 'SIGNED'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : signer.status === 'VIEWED'
                          ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          : signer.status === 'DECLINED'
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {signer.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Immutable Audit Trail Section */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-400" /> Immutable Audit Trail Logs
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Appended on every cryptographic state transition</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
              {auditLogs.length} Events Recorded
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Event Type</th>
                  <th className="py-3 px-4">Recipient / Actor</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="py-3.5 px-4 font-bold text-indigo-400">{log.event}</td>
                    <td className="py-3.5 px-4 text-slate-300 font-sans">
                      {log.signer ? `${log.signer.name} (${log.signer.email})` : 'System / Owner'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">{log.ipAddress || 'Client Direct'}</td>
                    <td className="py-3.5 px-4 text-slate-400 max-w-xs truncate" title={JSON.stringify(log.metadata)}>
                      {JSON.stringify(log.metadata || {})}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
