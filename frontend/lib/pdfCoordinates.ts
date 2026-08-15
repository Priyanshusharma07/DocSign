/**
 * Unified Coordinate Conversion Utility for E-Signature Fields
 * Standardizes conversions between:
 * - Browser DOM / Canvas pixels (top-left origin: X right, Y down)
 * - Normalized relative ratios (0.0 to 1.0)
 * - PDF page points (bottom-left origin: X right, Y up)
 */

export interface NormalizedRect {
  x: number;      // 0.0 - 1.0 ratio from left
  y: number;      // 0.0 - 1.0 ratio from top
  width: number;  // 0.0 - 1.0 ratio of page width
  height: number; // 0.0 - 1.0 ratio of page height
}

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfPointRect {
  x: number;      // PDF points from left
  y: number;      // PDF points from bottom
  width: number;  // PDF width points
  height: number; // PDF height points
}

export class PdfCoordinateService {
  /**
   * Convert browser top-left pixel coordinates into normalized [0..1] ratios
   */
  static pixelsToNormalized(
    pixelRect: PixelRect,
    viewportWidth: number,
    viewportHeight: number,
  ): NormalizedRect {
    return {
      x: Math.max(0, Math.min(1, pixelRect.x / viewportWidth)),
      y: Math.max(0, Math.min(1, pixelRect.y / viewportHeight)),
      width: Math.max(0.01, Math.min(1, pixelRect.width / viewportWidth)),
      height: Math.max(0.01, Math.min(1, pixelRect.height / viewportHeight)),
    };
  }

  /**
   * Convert normalized [0..1] ratios into browser top-left pixel coordinates
   */
  static normalizedToPixels(
    normalized: NormalizedRect,
    viewportWidth: number,
    viewportHeight: number,
  ): PixelRect {
    return {
      x: normalized.x * viewportWidth,
      y: normalized.y * viewportHeight,
      width: normalized.width * viewportWidth,
      height: normalized.height * viewportHeight,
    };
  }

  /**
   * Convert normalized [0..1] ratios into PDF points (bottom-left origin)
   * Critical for pdf-lib stamping
   */
  static normalizedToPdfPoints(
    normalized: NormalizedRect,
    pdfPageWidth: number,
    pdfPageHeight: number,
  ): PdfPointRect {
    const widthPoints = normalized.width * pdfPageWidth;
    const heightPoints = normalized.height * pdfPageHeight;
    const xPoints = normalized.x * pdfPageWidth;
    
    // PDF origin (0,0) is at bottom-left corner
    // Normalized Y (0,0) is at top-left corner
    const yPoints = pdfPageHeight - (normalized.y * pdfPageHeight) - heightPoints;

    return {
      x: xPoints,
      y: yPoints,
      width: widthPoints,
      height: heightPoints,
    };
  }
}
