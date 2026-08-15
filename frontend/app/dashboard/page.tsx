'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Navbar } from '../../components/dashboard/Navbar';
import { api } from '../../lib/api';
import { FileText, Send, CheckCircle2, Clock, XCircle, AlertTriangle, PlusCircle, ArrowUpRight, ShieldCheck } from 'lucide-react';

export default function DashboardPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDocs() {
      try {
        const data = await api.documents.list();
        setDocuments(data || []);
      } catch (err) {
        console.error('Failed to load documents:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDocs();
  }, []);

  const counts = {
    draft: documents.filter((d) => d.status === 'DRAFT').length,
    sent: documents.filter((d) => d.status === 'SENT').length,
    inProgress: documents.filter((d) => d.status === 'IN_PROGRESS').length,
    completed: documents.filter((d) => d.status === 'COMPLETED').length,
    declined: documents.filter((d) => d.status === 'DECLINED').length,
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 rounded-3xl p-6 md:p-8 backdrop-blur-md">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Real Estate E-Signing Workflows</h1>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl">
              All PDF files remain strictly inside client browser memory. Only cryptographic SHA-256 metadata & workflow status are stored.
            </p>
          </div>
          <Link
            href="/documents/new"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/30 transition shrink-0"
          >
            <PlusCircle className="w-5 h-5" /> Start New Signing Request
          </Link>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Drafts</span>
              <FileText className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-3xl font-bold text-white">{counts.draft}</div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between text-blue-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Sent</span>
              <Send className="w-4 h-4" />
            </div>
            <div className="text-3xl font-bold text-blue-400">{counts.sent}</div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between text-amber-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">In Progress</span>
              <Clock className="w-4 h-4" />
            </div>
            <div className="text-3xl font-bold text-amber-400">{counts.inProgress}</div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between text-emerald-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Completed</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-3xl font-bold text-emerald-400">{counts.completed}</div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 shadow-lg col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-rose-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Declined</span>
              <XCircle className="w-4 h-4" />
            </div>
            <div className="text-3xl font-bold text-rose-400">{counts.declined}</div>
          </div>
        </div>

        {/* Recent Workflows Table */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Recent Document Workflows</h2>
              <p className="text-xs text-slate-400">Metadata-only tracking system</p>
            </div>
            <Link
              href="/documents"
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="text-center py-12 text-slate-500 text-sm animate-pulse">Loading workflow metadata...</div>
          ) : documents.length === 0 ? (
            <div className="text-center py-16 border-2 border-dashed border-slate-800 rounded-2xl">
              <FileText className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-300">No documents yet</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">Start by uploading a local PDF document to compute SHA-256 metadata.</p>
              <Link
                href="/documents/new"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition"
              >
                <PlusCircle className="w-4 h-4" /> Create First Document
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Document Title</th>
                    <th className="py-3 px-4">SHA-256 Hash</th>
                    <th className="py-3 px-4">Pages</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {documents.slice(0, 5).map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-4 px-4 font-semibold text-slate-200">
                        <Link href={`/documents/${doc.id}`} className="hover:text-indigo-400 transition">
                          {doc.name}
                        </Link>
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-slate-500 truncate max-w-[140px]" title={doc.documentHash}>
                        {doc.documentHash}
                      </td>
                      <td className="py-4 px-4 text-slate-400">{doc.pageCount}</td>
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                            doc.status === 'COMPLETED'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : doc.status === 'SENT' || doc.status === 'IN_PROGRESS'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : doc.status === 'DECLINED'
                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {doc.status}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        <Link
                          href={`/prepare/${doc.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/10 text-indigo-400 hover:bg-indigo-600/20 transition"
                        >
                          Prepare / Workflow
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Security Architecture Compliance Banner */}
        <div className="bg-gradient-to-r from-indigo-950/60 to-slate-900/60 border border-indigo-500/20 rounded-3xl p-6 flex items-start gap-4">
          <ShieldCheck className="w-8 h-8 text-indigo-400 shrink-0 mt-1" />
          <div>
            <h4 className="text-base font-bold text-white">Cryptographic Document Boundary Verified</h4>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              No PDF files, page renders, extracted text, or signature images are stored in Neon PostgreSQL or persistent storage.
              All signature stamping & PDF rendering occurs isolated inside your web browser.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
