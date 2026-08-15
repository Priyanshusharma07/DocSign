'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import confetti from 'canvas-confetti';
import { PdfViewerCanvas } from '@/components/pdf/PdfViewerCanvas';
import { FieldOverlay, FieldItem } from '@/components/signing/FieldOverlay';
import { SignaturePad } from '@/components/signing/SignaturePad';
import { stampSignedPdfAndDownload } from '@/lib/pdfStamper';
import { calculateDocumentHash, readFileAsArrayBuffer } from '@/lib/pdfHash';
import { api, ApiError } from '@/lib/api';
import {
  ShieldCheck,
  Upload,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  XCircle,
  Check,
  AlertTriangle,
} from 'lucide-react';

export default function PublicSigningPage() {
  const params = useParams();
  const token = params?.token as string;

  const [session, setSession] = useState<any>(null);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [verifiedHash, setVerifiedHash] = useState<boolean>(false);
  const [hashError, setHashError] = useState<string>('');

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.2);
  const [viewportDims, setViewportDims] = useState<{ width: number; height: number }>({ width: 600, height: 800 });

  const [fields, setFields] = useState<FieldItem[]>([]);
  const [activeSigningField, setActiveSigningField] = useState<FieldItem | null>(null);

  const [completing, setCompleting] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [showDeclineModal, setShowDeclineModal] = useState<boolean>(false);
  const [declineReason, setDeclineReason] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!token) return;
    loadSession();
  }, [token]);

  async function loadSession() {
    try {
      const data = await api.signingSession.get(token);
      setSession(data);
      setTotalPages(data.pageCount || 1);

      if (data.fields) {
        setFields(
          data.fields.map((f: any) => ({
            id: f.id,
            type: f.type,
            pageNumber: f.pageNumber,
            normalized: { x: f.x, y: f.y, width: f.width, height: f.height },
            signerId: data.signer.id,
            signerName: data.signer.name,
            required: f.required,
            completed: f.completed,
          })),
        );
      }
    } catch (err: any) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to load signing session.');
      }
    } fontkit: {
      setLoading(false);
    }
  }

  const handleSelectLocalDocument = async (file: File) => {
    try {
      setHashError('');
      setLoading(true);

      const buffer = await readFileAsArrayBuffer(file);
      const computedHash = await calculateDocumentHash(buffer);

      await api.signingSession.verifyHash(token, computedHash);

      setPdfBuffer(buffer);
      setVerifiedHash(true);
    } catch (err: any) {
      console.error(err);
      if (err instanceof ApiError) {
        setHashError(err.message);
      } else {
        setHashError('Document SHA-256 hash mismatch! Please select the exact document file.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFieldClick = (field: FieldItem) => {
    if (!verifiedHash) return;
    if (field.type === 'SIGNATURE' || field.type === 'INITIAL') {
      setActiveSigningField(field);
    } else if (field.type === 'CHECKBOX') {
      const newValue = field.value === 'checked' ? '' : 'checked';
      updateFieldState(field.id, newValue, true);
    } else if (field.type === 'DATE') {
      const today = new Date().toLocaleDateString();
      updateFieldState(field.id, today, true);
    } else {
      const textVal = prompt('Enter value for text field:', field.value || '') || '';
      if (textVal) {
        updateFieldState(field.id, textVal, true);
      }
    }
  };

  const handleAdoptSignature = async (signatureDataUrl: string) => {
    if (!activeSigningField) return;

    await updateFieldState(activeSigningField.id, signatureDataUrl, true);
    setActiveSigningField(null);
  };

  const updateFieldState = async (fieldId: string, value: string, completed: boolean) => {
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, value, completed } : f)),
    );

    try {
      await api.signingSession.markFieldCompletion(token, fieldId, completed);
    } catch (err) {
      console.error('Failed to report field completion:', err);
    }
  };

  const handleFinishSigning = async () => {
    if (!pdfBuffer || !session) return;

    const remainingRequired = fields.filter((f) => f.required && !f.completed);
    if (remainingRequired.length > 0) {
      alert(`Please complete all required fields before finishing. ${remainingRequired.length} field(s) remaining.`);
      return;
    }

    setCompleting(true);
    try {
      const fieldsToStamp = fields.map((f) => ({
        id: f.id,
        type: f.type,
        pageNumber: f.pageNumber,
        normalized: f.normalized,
        value: f.value,
        signerName: session.signer.name,
      }));

      await stampSignedPdfAndDownload(
        pdfBuffer,
        fieldsToStamp,
        `Signed_${session.documentName.replace(/\.pdf$/i, '')}.pdf`,
      );

      await api.signingSession.complete(token, session.documentHash);

      confetti({
        particleCount: 120,
        spread: 70,
        origin: { y: 0.6 },
      });

      setIsCompleted(true);
    } catch (err: any) {
      alert('Error finalizing document signing: ' + (err.message || 'Unknown error'));
    } finally {
      setCompleting(false);
    }
  };

  const handleDecline = async () => {
    if (!declineReason.trim()) return;
    try {
      await api.signingSession.decline(token, declineReason);
      alert('Signing request declined.');
      window.location.reload();
    } catch (err: any) {
      alert('Failed to decline request.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm animate-pulse">
        Initializing secure signing session...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <XCircle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-white">Signing Session Invalid</h2>
          <p className="text-sm text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  const remainingRequiredCount = fields.filter((f) => f.required && !f.completed).length;

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <header className="bg-slate-900/90 border-b border-slate-800 px-4 sm:px-6 py-3 sticky top-0 z-40 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-xs">
            AS
          </div>
          <div>
            <h1 className="text-sm font-bold text-white">{session?.documentName}</h1>
            <p className="text-[10px] text-slate-400">Signing as: {session?.signer?.name} ({session?.signer?.email})</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {verifiedHash && !isCompleted && (
            <>
              <span className="text-xs font-semibold text-slate-300 hidden sm:inline">
                {remainingRequiredCount > 0
                  ? `${remainingRequiredCount} required field(s) remaining`
                  : 'All required fields completed!'}
              </span>
              <button
                onClick={handleFinishSigning}
                disabled={completing || remainingRequiredCount > 0}
                className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 shadow-lg shadow-emerald-600/30 transition"
              >
                <Check className="w-4 h-4" /> {completing ? 'Stamping & Downloading...' : 'Finish Signing'}
              </button>
              <button
                onClick={() => setShowDeclineModal(true)}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition"
              >
                Decline
              </button>
            </>
          )}
        </div>
      </header>

      {isCompleted ? (
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-16 text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-emerald-500/10 border-2 border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-2xl">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-white">Signing Completed Successfully!</h2>
            <p className="text-sm text-slate-400">
              Your signature has been cryptographically stamped into the PDF. The final document was downloaded directly to your device.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-400 font-mono">
            SHA-256 Verified • Zero PDF Server Persistence
          </div>
        </main>
      ) : !verifiedHash ? (
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12 flex flex-col justify-center">
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-8 space-y-6 shadow-2xl backdrop-blur-xl">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-bold text-white">Verify Local Document File</h2>
              <p className="text-xs text-slate-400">
                Because document files are never stored on our server, select your local PDF copy of{' '}
                <strong className="text-indigo-300">{session?.documentName}</strong> to verify its SHA-256 hash.
              </p>
            </div>

            {hashError && (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{hashError}</span>
              </div>
            )}

            <div className="border-2 border-dashed border-slate-800 hover:border-indigo-500/50 rounded-2xl p-8 text-center transition cursor-pointer relative">
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => e.target.files?.[0] && handleSelectLocalDocument(e.target.files[0])}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              <Upload className="w-10 h-10 text-indigo-400 mx-auto mb-2" />
              <div className="text-sm font-bold text-white">Click or Drop {session?.documentName} here</div>
              <div className="text-[10px] text-slate-500 mt-1">Expected SHA-256: {session?.documentHash?.substring(0, 32)}...</div>
            </div>
          </div>
        </main>
      ) : (
        <main className="flex-1 p-4 sm:p-6 flex flex-col items-center space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-2 flex items-center gap-4 text-xs font-semibold text-slate-300">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1 rounded hover:bg-slate-800 disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1 rounded hover:bg-slate-800 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="h-4 w-px bg-slate-800" />

            <button onClick={() => setScale((s) => Math.max(0.8, s - 0.1))} className="p-1 hover:bg-slate-800 rounded">
              <ZoomOut className="w-4 h-4" />
            </button>
            <span>{Math.round(scale * 100)}%</span>
            <button onClick={() => setScale((s) => Math.min(2.0, s + 0.1))} className="p-1 hover:bg-slate-800 rounded">
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <PdfViewerCanvas
            pdfBuffer={pdfBuffer!}
            currentPage={currentPage}
            scale={scale}
            onPageRendered={(dims) => {
              setViewportDims({ width: dims.width, height: dims.height });
              setTotalPages(dims.totalPages);
            }}
          >
            <div className="absolute inset-0">
              {fields
                .filter((f) => f.pageNumber === currentPage)
                .map((field) => (
                  <FieldOverlay
                    key={field.id}
                    field={field}
                    viewportWidth={viewportDims.width}
                    viewportHeight={viewportDims.height}
                    isCurrentSigner={field.signerId === session.signer.id}
                    onClick={() => handleFieldClick(field)}
                  />
                ))}
            </div>
          </PdfViewerCanvas>
        </main>
      )}

      {activeSigningField && (
        <SignaturePad
          signerName={session?.signer?.name}
          onSave={handleAdoptSignature}
          onCancel={() => setActiveSigningField(null)}
        />
      )}

      {showDeclineModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-bold text-white">Decline to Sign</h3>
            <p className="text-xs text-slate-400">Please provide a reason for declining this request.</p>
            <textarea
              required
              rows={3}
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="e.g. Terms on page 2 require revision..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setShowDeclineModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-400">
                Cancel
              </button>
              <button onClick={handleDecline} className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-bold text-white">
                Confirm Decline
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
