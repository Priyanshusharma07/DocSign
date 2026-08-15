'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Navbar } from '../../components/dashboard/Navbar';
import { api } from '../../lib/api';
import { FileText, PlusCircle, ExternalLink, ShieldAlert, Trash2 } from 'lucide-react';

export default function DocumentsListPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDocs();
  }, []);

  async function loadDocs() {
    try {
      const data = await api.documents.list();
      setDocuments(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this document metadata?')) return;
    try {
      await api.documents.delete(id);
      setDocuments(documents.filter((d) => d.id !== id));
    } catch (err) {
      alert('Failed to delete document metadata');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Document Workflows</h1>
            <p className="text-sm text-slate-400">View and manage document metadata records</p>
          </div>
          <Link
            href="/documents/new"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/20"
          >
            <PlusCircle className="w-4 h-4" /> New Document Metadata
          </Link>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl">
          {loading ? (
            <div className="py-12 text-center text-slate-500 text-sm animate-pulse">Loading documents...</div>
          ) : documents.length === 0 ? (
            <div className="py-16 text-center text-slate-400">No documents found. Click Create Document to add one.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Document Title</th>
                    <th className="py-3 px-4">SHA-256 Hash</th>
                    <th className="py-3 px-4">Page Count</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Recipients</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {documents.map((doc) => {
                    const activeReq = doc.signingRequests?.[0];
                    return (
                      <tr key={doc.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-4 px-4 font-semibold text-slate-200">
                          <Link href={`/documents/${doc.id}`} className="hover:text-indigo-400 transition flex items-center gap-2">
                            <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                            {doc.name}
                          </Link>
                        </td>
                        <td className="py-4 px-4 font-mono text-xs text-slate-500 truncate max-w-[160px]" title={doc.documentHash}>
                          {doc.documentHash}
                        </td>
                        <td className="py-4 px-4 text-slate-400">{doc.pageCount} pages</td>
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
                        <td className="py-4 px-4 text-slate-400">
                          {activeReq ? `${activeReq.signers?.length || 0} Signers` : '0 Signers'}
                        </td>
                        <td className="py-4 px-4 text-right flex items-center justify-end gap-2">
                          <Link
                            href={`/prepare/${doc.id}`}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/10 text-indigo-400 hover:bg-indigo-600/20 transition"
                          >
                            Prepare / Send
                          </Link>
                          <Link
                            href={`/documents/${doc.id}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
                            title="View Metadata & Audit Trail"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => handleDelete(doc.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition"
                            title="Delete Document Metadata"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
