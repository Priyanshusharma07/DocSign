import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { PdfCoordinateService, NormalizedRect } from './pdfCoordinates';

export interface FieldToStamp {
  id: string;
  type: 'SIGNATURE' | 'INITIAL' | 'NAME' | 'DATE' | 'TEXT' | 'CHECKBOX';
  pageNumber: number;
  normalized: NormalizedRect;
  value?: string;
  signerName?: string;
}

export async function stampSignedPdfAndDownload(
  originalPdfBuffer: ArrayBuffer,
  fields: FieldToStamp[],
  outputFileName: string = 'Signed_Document.pdf',
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(originalPdfBuffer);
  pdfDoc.registerFontkit(fontkit);

  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pages = pdfDoc.getPages();

  for (const field of fields) {
    const pageIndex = field.pageNumber - 1;
    if (pageIndex < 0 || pageIndex >= pages.length) continue;

    const page = pages[pageIndex];
    const { width: pdfWidth, height: pdfHeight } = page.getSize();

    const pdfPointRect = PdfCoordinateService.normalizedToPdfPoints(
      field.normalized,
      pdfWidth,
      pdfHeight,
    );

    if (field.type === 'SIGNATURE' || field.type === 'INITIAL') {
      if (field.value && field.value.startsWith('data:image/png;base64,')) {
        const imageBytes = base64ToUint8Array(field.value.split(',')[1]);
        const embeddedImage = await pdfDoc.embedPng(imageBytes);
        
        page.drawImage(embeddedImage, {
          x: pdfPointRect.x,
          y: pdfPointRect.y,
          width: pdfPointRect.width,
          height: pdfPointRect.height,
        });
      } else if (field.value) {
        page.drawText(field.value, {
          x: pdfPointRect.x + 5,
          y: pdfPointRect.y + (pdfPointRect.height / 3),
          size: Math.min(18, pdfPointRect.height * 0.5),
          font: helveticaBold,
          color: rgb(0.05, 0.15, 0.45),
        });
      }
    } else if (field.type === 'TEXT' || field.type === 'NAME' || field.type === 'DATE') {
      const textToDraw = field.value || (field.type === 'NAME' ? field.signerName : '');
      if (textToDraw) {
        page.drawText(textToDraw, {
          x: pdfPointRect.x + 4,
          y: pdfPointRect.y + (pdfPointRect.height / 4),
          size: Math.min(12, pdfPointRect.height * 0.45),
          font: helveticaFont,
          color: rgb(0.1, 0.1, 0.1),
        });
      }
    } else if (field.type === 'CHECKBOX') {
      if (field.value === 'checked' || field.value === 'true') {
        page.drawText('X', {
          x: pdfPointRect.x + (pdfPointRect.width / 4),
          y: pdfPointRect.y + (pdfPointRect.height / 4),
          size: Math.min(14, pdfPointRect.height * 0.6),
          font: helveticaBold,
          color: rgb(0.1, 0.1, 0.7),
        });
      }
    }

    page.drawRectangle({
      x: pdfPointRect.x,
      y: pdfPointRect.y,
      width: pdfPointRect.width,
      height: pdfPointRect.height,
      borderColor: rgb(0.2, 0.4, 0.8),
      borderWidth: 0.5,
      opacity: 0.15,
    });
  }

  const signedPdfBytes = await pdfDoc.save();

  downloadUint8ArrayAsFile(signedPdfBytes, outputFileName);

  return signedPdfBytes;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function downloadUint8ArrayAsFile(bytes: Uint8Array, fileName: string) {
  const blob = new Blob([bytes as any], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
