'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Navbar } from '@/components/dashboard/Navbar';
import { PdfViewerCanvas } from '@/components/pdf/PdfViewerCanvas';
import { FieldOverlay, FieldItem } from '@/components/signing/FieldOverlay';
import { readFileAsArrayBuffer, calculateDocumentHash } from '@/lib/pdfHash';
import { PdfCoordinateService, NormalizedRect } from '@/lib/pdfCoordinates';
import { api, ApiError } from '@/lib/api';
import {
  PenTool,
  UserPlus,
  Send,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Calendar,
  CheckSquare,
  FileText,
  User,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  Upload,
} from 'lucide-react';

interface Signer {
  id: string;
  name: string;
  email: string;
  role: string;
  color: string;
  signingOrder: number;
}

const SIGNER_COLORS = ['#4f46e5', '#059669', '#d97706', '#dc2626', '#7c3aed'];

export default function PrepareDocumentPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [documentMeta, setDocumentMeta] = useState<any>(null);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.2);
  const [viewportDims, setViewportDims] = useState<{ width: number; height: number }>({ width: 600, height: 800 });

  const [signers, setSigners] = useState<Signer[]>([
    { id: 'signer-1', name: 'John Doe', email: 'buyer@example.com', role: 'BUYER', color: SIGNER_COLORS[0], signingOrder: 1 },
  ]);
  const [selectedSignerId, setSelectedSignerId] = useState<string>('signer-1');

  const [newSignerName, setNewSignerName] = useState('');
  const [newSignerEmail, setNewSignerEmail] = useState('');
  const [newSignerRole, setNewSignerRole] = useState('SELLER');

  const [fields, setFields] = useState<FieldItem[]>([]);
  const [selectedFieldType, setSelectedFieldType] = useState<FieldItem['type']>('SIGNATURE');

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const [dispatchedLinks, setDispatchedLinks] = useState<Array<{ name: string; email: string; url: string }> | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    loadDocument();
  }, [id]);

  async function loadDocument() {
    try {
      const doc = await api.documents.get(id);
      setDocumentMeta(doc);
      setTotalPages(doc.pageCount || 1);
    } catch (err) {
      console.error(err);
      setError('Failed to load document metadata');
    } finally {
      setLoading(false);
    }
  }

  const handleLocalPdfUpload = async (file: File) => {
    try {
      setLoading(true);
      setError('');
      const buffer = await readFileAsArrayBuffer(file);
      const hash = await calculateDocumentHash(buffer);

      if (documentMeta && hash.toLowerCase() !== documentMeta.documentHash.toLowerCase()) {
        setError('Selected local PDF hash does not match document metadata! Please select the exact original PDF.');
        return;
      }

      setPdfBuffer(buffer);
    } catch (err: any) {
      setError('Failed to parse local PDF file.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddSigner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSignerName || !newSignerEmail) return;

    const newSigner: Signer = {
      id: `signer-${signers.length + 1}`,
      name: newSignerName,
      email: newSignerEmail,
      role: newSignerRole,
      color: SIGNER_COLORS[signers.length % SIGNER_COLORS.length],
      signingOrder: signers.length + 1,
    };

    setSigners([...signers, newSigner]);
    setSelectedSignerId(newSigner.id);
    setNewSignerName('');
    setNewSignerEmail('');
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pdfBuffer) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const defaultW = selectedFieldType === 'SIGNATURE' || selectedFieldType === 'INITIAL' ? 140 : 120;
    const defaultH = selectedFieldType === 'SIGNATURE' ? 45 : 35;

    const pixelRect = {
      x: clickX,
      y: clickY,
      width: defaultW,
      height: defaultH,
    };

    const normalized = PdfCoordinateService.pixelsToNormalized(pixelRect, viewportDims.width, viewportDims.height);
    const activeSigner = signers.find((s) => s.id === selectedSignerId) || signers[0];

    const newField: FieldItem = {
      id: `field-${Date.now()}`,
      type: selectedFieldType,
      pageNumber: currentPage,
      normalized,
      signerId: activeSigner.id,
      signerName: activeSigner.name,
      signerColor: activeSigner.color,
      required: true,
    };

    setFields([...fields, newField]);
  };

  const handleRemoveField = (fieldId: string) => {
    setFields(fields.filter((f) => f.id !== fieldId));
  };

  const handleSendRequest = async () => {
    if (fields.length === 0) {
      alert('Please place at least one signature field on the document before sending.');
      return;
    }

    setSending(true);
    setError('');

    try {
      const reqDto = {
        signers: signers.map((s) => ({
          name: s.name,
          email: s.email,
          role: s.role,
          signingOrder: s.signingOrder,
        })),
        fields: fields.map((f) => {
          const matchedSigner = signers.find((s) => s.id === f.signerId) || signers[0];
          return {
            signerEmailOrId: matchedSigner.email,
            type: f.type,
            pageNumber: f.pageNumber,
            x: f.normalized.x,
            y: f.normalized.y,
            width: f.normalized.width,
            height: f.normalized.height,
            required: f.required !== false,
          };
        }),
      };

      const createdRequest = await api.signingRequests.create(id, reqDto);
      const sendResult = await api.signingRequests.send(createdRequest.id);

      if (sendResult.signerLinks) {
        setDispatchedLinks(sendResult.signerLinks);
      }
    } catch (err: any) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to dispatch signing request.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Navbar />

      <div className="bg-slate-900 border-b border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between sticky top-16 z-30">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/documents')} className="p-2 text-slate-400 hover:text-white rounded-lg">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">{documentMeta?.name || 'Prepare Document'}</h2>
            <p className="text-[10px] text-slate-400 font-mono">SHA-256: {documentMeta?.documentHash?.substring(0, 24)}...</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSendRequest}
            disabled={sending || fields.length === 0}
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 shadow-md shadow-indigo-600/30 transition"
          >
            <Send className="w-4 h-4" /> {sending ? 'Dispatching...' : 'Save & Send Signing Request'}
          </button>
        </div>
      </div>

      {error && (
        <div className="max-w-7xl mx-auto w-full px-4 mt-4">
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-400" /> 1. Select / Add Recipients
            </h3>

            <div className="space-y-2">
              {signers.map((s) => (
                <div
                  key={s.id}
                  onClick={() => setSelectedSignerId(s.id)}
                  className={`p-3 rounded-2xl border cursor-pointer transition flex items-center justify-between ${
                    selectedSignerId === s.id
                      ? 'bg-slate-800 border-indigo-500 shadow-md'
                      : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
                    <div>
                      <div className="text-xs font-bold text-white">{s.name}</div>
                      <div className="text-[10px] text-slate-400">{s.email}</div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold text-white" style={{ backgroundColor: s.color }}>
                    {s.role}
                  </span>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSigner} className="pt-3 border-t border-slate-800 space-y-2">
              <input
                type="text"
                placeholder="Recipient Name"
                value={newSignerName}
                onChange={(e) => setNewSignerName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
              />
              <input
                type="email"
                placeholder="Recipient Email"
                value={newSignerEmail}
                onChange={(e) => setNewSignerEmail(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
              />
              <button
                type="submit"
                className="w-full py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1 transition"
              >
                <UserPlus className="w-3.5 h-3.5" /> Add Recipient
              </button>
            </form>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <PenTool className="w-4 h-4 text-emerald-400" /> 2. Pick Field & Click PDF Canvas
            </h3>

            <div className="grid grid-cols-2 gap-2">
              {[
                { type: 'SIGNATURE', label: 'Signature', icon: PenTool },
                { type: 'INITIAL', label: 'Initial', icon: PenTool },
                { type: 'NAME', label: 'Full Name', icon: User },
                { type: 'DATE', label: 'Date Signed', icon: Calendar },
                { type: 'TEXT', label: 'Text Field', icon: FileText },
                { type: 'CHECKBOX', label: 'Checkbox', icon: CheckSquare },
              ].map((item) => {
                const Icon = item.icon;
                const active = selectedFieldType === item.type;
                return (
                  <button
                    key={item.type}
                    onClick={() => setSelectedFieldType(item.type as FieldItem['type'])}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/30'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" /> {item.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              Click anywhere on the PDF page canvas to place the selected field for the active recipient.
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4 flex flex-col items-center">
          {!pdfBuffer ? (
            <div className="w-full bg-slate-900/80 border-2 border-dashed border-slate-800 rounded-3xl p-12 text-center space-y-4">
              <Upload className="w-12 h-12 text-indigo-400 mx-auto" />
              <div>
                <h3 className="text-base font-bold text-white">Load Local PDF for Field Placement</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  Select the original PDF file from your device to render the visual page canvas in browser memory.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white cursor-pointer transition">
                <Upload className="w-4 h-4" /> Select PDF File
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => e.target.files?.[0] && handleLocalPdfUpload(e.target.files[0])}
                  className="hidden"
                />
              </label>
            </div>
          ) : (
            <>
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
                pdfBuffer={pdfBuffer}
                currentPage={currentPage}
                scale={scale}
                onPageRendered={(dims) => {
                  setViewportDims({ width: dims.width, height: dims.height });
                  setTotalPages(dims.totalPages);
                }}
              >
                <div className="absolute inset-0 cursor-crosshair" onClick={handleCanvasClick}>
                  {fields
                    .filter((f) => f.pageNumber === currentPage)
                    .map((field) => (
                      <FieldOverlay
                        key={field.id}
                        field={field}
                        viewportWidth={viewportDims.width}
                        viewportHeight={viewportDims.height}
                        isPreparationMode={true}
                        onDelete={() => handleRemoveField(field.id)}
                      />
                    ))}
                </div>
              </PdfViewerCanvas>
            </>
          )}
        </div>
      </div>

      {dispatchedLinks && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 w-full max-w-xl space-y-6 shadow-2xl">
            <div className="flex items-center gap-3 text-emerald-400">
              <ShieldCheck className="w-8 h-8" />
              <div>
                <h3 className="text-xl font-bold text-white">Signing Request Dispatched!</h3>
                <p className="text-xs text-slate-400">Single-use cryptographically secured tokens generated.</p>
              </div>
            </div>

            <div className="space-y-3">
              {dispatchedLinks.map((link, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                    <span>{link.name} ({link.email})</span>
                    <span className="text-[10px] text-emerald-400 uppercase">Token Active</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={link.url}
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-indigo-400 focus:outline-none"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(link.url);
                        setCopiedUrl(link.url);
                        setTimeout(() => setCopiedUrl(null), 2000);
                      }}
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white flex items-center gap-1 transition"
                    >
                      {copiedUrl === link.url ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedUrl === link.url ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => router.push(`/documents/${id}`)}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold text-white shadow-lg transition"
              >
                Go to Document Dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
