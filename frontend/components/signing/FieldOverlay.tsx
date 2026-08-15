'use client';

import React from 'react';
import { PenTool, FileText, Calendar, CheckSquare, User, Trash2, CheckCircle2 } from 'lucide-react';
import { NormalizedRect, PdfCoordinateService } from '../../lib/pdfCoordinates';

export interface FieldItem {
  id: string;
  type: 'SIGNATURE' | 'INITIAL' | 'NAME' | 'DATE' | 'TEXT' | 'CHECKBOX';
  pageNumber: number;
  normalized: NormalizedRect;
  signerId: string;
  signerName?: string;
  signerColor?: string;
  required?: boolean;
  completed?: boolean;
  value?: string;
}

interface FieldOverlayProps {
  field: FieldItem;
  viewportWidth: number;
  viewportHeight: number;
  isPreparationMode?: boolean;
  isCurrentSigner?: boolean;
  onClick?: () => void;
  onDelete?: () => void;
  onPositionChange?: (newNormalized: NormalizedRect) => void;
}

export const FieldOverlay: React.FC<FieldOverlayProps> = ({
  field,
  viewportWidth,
  viewportHeight,
  isPreparationMode = false,
  isCurrentSigner = true,
  onClick,
  onDelete,
}) => {
  const pixelRect = PdfCoordinateService.normalizedToPixels(field.normalized, viewportWidth, viewportHeight);

  const getIcon = () => {
    switch (field.type) {
      case 'SIGNATURE':
        return <PenTool className="w-4 h-4" />;
      case 'INITIAL':
        return <PenTool className="w-3.5 h-3.5" />;
      case 'NAME':
        return <User className="w-4 h-4" />;
      case 'DATE':
        return <Calendar className="w-4 h-4" />;
      case 'CHECKBOX':
        return <CheckSquare className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const signerColor = field.signerColor || '#4f46e5';

  return (
    <div
      onClick={onClick}
      className={`absolute cursor-pointer transition-all rounded-lg border-2 flex items-center justify-between px-2 py-1 select-none ${
        field.completed
          ? 'bg-emerald-50/90 border-emerald-500 text-emerald-800'
          : isCurrentSigner
          ? 'bg-indigo-50/90 border-indigo-600 text-indigo-900 shadow-md hover:scale-[1.02] animate-pulse'
          : 'bg-slate-100/80 border-slate-300 text-slate-500 opacity-60 pointer-events-none'
      }`}
      style={{
        left: `${pixelRect.x}px`,
        top: `${pixelRect.y}px`,
        width: `${pixelRect.width}px`,
        height: `${pixelRect.height}px`,
        borderColor: field.completed ? '#10b981' : signerColor,
      }}
    >
      <div className="flex items-center gap-1.5 overflow-hidden text-xs font-semibold">
        {field.completed ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : getIcon()}
        <span className="truncate">
          {field.completed
            ? field.type === 'CHECKBOX' ? 'Checked' : 'Signed'
            : field.value || `${field.type} ${field.required ? '*' : ''}`}
        </span>
      </div>

      {isPreparationMode && onDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition"
          title="Remove field"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}

      {/* Signer Tag Badge */}
      {isPreparationMode && field.signerName && (
        <span
          className="absolute -top-5 left-0 px-1.5 py-0.5 rounded text-[10px] font-bold text-white uppercase tracking-wider"
          style={{ backgroundColor: signerColor }}
        >
          {field.signerName}
        </span>
      )}
    </div>
  );
};
