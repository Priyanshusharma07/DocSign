'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

interface PdfViewerCanvasProps {
  pdfBuffer: ArrayBuffer;
  currentPage: number;
  scale?: number;
  onPageRendered?: (dimensions: { width: number; height: number; totalPages: number }) => void;
  children?: React.ReactNode;
}

export const PdfViewerCanvas: React.FC<PdfViewerCanvasProps> = ({
  pdfBuffer,
  currentPage,
  scale = 1.2,
  onPageRendered,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({ width: 600, height: 800 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const loadPdf = async () => {
      try {
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(pdfBuffer.slice(0)) });
        const doc = await loadingTask.promise;
        if (isMounted) {
          setPdfDoc(doc);
        }
      } catch (err) {
        console.error('Failed to load PDF document in canvas viewer:', err);
      } fontkit: {
        if (isMounted) setLoading(false);
      }
    };

    if (pdfBuffer && pdfBuffer.byteLength > 0) {
      loadPdf();
    }

    return () => {
      isMounted = false;
    };
  }, [pdfBuffer]);

  useEffect(() => {
    if (!pdfDoc || currentPage < 1 || currentPage > pdfDoc.numPages) return;

    let isMounted = true;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(currentPage);
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const renderContext: any = {
          canvasContext: context,
          viewport: viewport,
        };

        await page.render(renderContext).promise;

        if (isMounted) {
          setDimensions({ width: viewport.width, height: viewport.height });
          if (onPageRendered) {
            onPageRendered({
              width: viewport.width,
              height: viewport.height,
              totalPages: pdfDoc.numPages,
            });
          }
        }
      } catch (err) {
        console.error('Error rendering PDF page canvas:', err);
      }
    };

    renderPage();

    return () => {
      isMounted = false;
    };
  }, [pdfDoc, currentPage, scale, onPageRendered]);

  return (
    <div className="relative inline-block border border-slate-300 rounded-xl shadow-xl bg-white overflow-hidden" ref={containerRef}>
      {loading && (
        <div className="w-[600px] h-[800px] flex items-center justify-center bg-slate-100 text-slate-500 text-sm font-medium animate-pulse">
          Parsing PDF page rendering in browser memory...
        </div>
      )}
      <canvas ref={canvasRef} className="block select-none" />
      <div
        className="absolute inset-0 pointer-events-auto"
        style={{ width: dimensions.width, height: dimensions.height }}
      >
        {children}
      </div>
    </div>
  );
};
