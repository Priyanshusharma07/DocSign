'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '../../../components/dashboard/Navbar';
import { calculateDocumentHash, readFileAsArrayBuffer } from '../../../lib/pdfHash';
import { api, ApiError } from '../../../lib/api';
import { PDFDocument } from 'pdf-lib';
import { Upload, FileCheck, Shield, ArrowRight, AlertTriangle } from 'lucide-react';

export default function NewDocumentPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [docHash, setDocHash] = useState<string>('');
  const [pageCount, setPageCount] = useState<number>(0);
  const [docName, setDocName] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleFileChange = async (selectedFile: File) => {
    if (selectedFile.type !== 'application/pdf') {
      setError('Only PDF documents are supported.');
      return;
    }

    setError('');
    setFile(selectedFile);
    setDocName(selectedFile.name);
    setLoading(true);

    try {
      // 1. Read file as ArrayBuffer in browser memory
      const arrayBuffer = await readFileAsArrayBuffer(selectedFile);

      // 2. Compute SHA-256 hash using native Web Crypto API
      const hash = await calculateDocumentHash(arrayBuffer);
      setDocHash(hash);

      // 3. Extract page count via pdf-lib in browser memory
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      setPageCount(pdfDoc.getPageCount());
    } catch (err: any) {
      console.error(err);
      setError('Failed to process PDF in browser memory: ' + (err.message || 'Invalid PDF file'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docHash || pageCount < 1) {
      setError('Document verification incomplete.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Send ONLY metadata to backend!
      const doc = await api.documents.create({
        name: docName,
        documentHash: docHash,
        mimeType: 'application/pdf',
        pageCount: pageCount,
      });

      // Redirect to preparation canvas workspace
      router.push(`/prepare/${doc.id}`);
    } catch (err: any) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to create document metadata');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-10 space-y-8">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold">
            <Shield className="w-3.5 h-3.5" /> Client-Side Hash Verification
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Create New Document Metadata</h1>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Select a PDF document locally. Your browser computes the SHA-256 fingerprint. The actual document content NEVER uploads to our backend.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* File Picker Container */}
          <div className="bg-slate-900/80 border-2 border-dashed border-slate-800 hover:border-indigo-500/50 rounded-3xl p-8 text-center transition duration-200 cursor-pointer relative overflow-hidden group">
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => e.target.files?.[0] && handleFileChange(e.target.files[0])}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
            />

            {file ? (
              <div className="space-y-3 z-10 relative">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                  <FileCheck className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{file.name}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{(file.size / 1024 / 1024).toFixed(2)} MB • {pageCount} Pages parsed</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 z-10 relative">
                <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto group-hover:scale-110 transition duration-200">
                  <Upload className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Click or Drag PDF file here</h3>
                  <p className="text-xs text-slate-400 mt-1">Supports standard PDF documents up to 50MB</p>
                </div>
              </div>
            )}
          </div>

          {/* Parsed Metadata Breakdown */}
          {docHash && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl">
              <h4 className="text-sm font-bold text-white uppercase tracking-wider text-slate-300">
                Calculated Cryptographic Metadata
              </h4>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Document Display Title
                  </label>
                  <input
                    type="text"
                    required
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    SHA-256 Fingerprint (Immutable Metadata)
                  </label>
                  <div className="p-3 rounded-xl bg-slate-950 font-mono text-xs text-emerald-400 border border-slate-800 break-all select-all">
                    {docHash}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Total Pages
                    </label>
                    <div className="p-2.5 rounded-xl bg-slate-950 text-sm font-bold text-white border border-slate-800">
                      {pageCount} Page(s)
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Server Storage Payload
                    </label>
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 text-xs font-bold text-emerald-400 border border-emerald-500/20">
                      0 Bytes (Metadata Only)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-5 py-3 rounded-2xl text-sm font-semibold text-slate-400 hover:text-white transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || !docHash}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 shadow-lg shadow-indigo-600/30 transition duration-200"
            >
              {loading ? 'Creating Metadata...' : 'Save Metadata & Prepare Workflow'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
