import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, Trash2, X, ShieldAlert } from 'lucide-react';

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  documentNumber: string;
  documentType: string; // 'QUOTATION' | 'INVOICE'
  customerName: string;
  isDeleting: boolean;
}

export default function DeleteConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  documentNumber,
  documentType,
  customerName,
  isDeleting
}: DeleteConfirmationModalProps) {

  // Handle ESC key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const docTypeName = documentType === 'QUOTATION' ? 'Quotation' : 'Invoice';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDeleting) {
      onConfirm();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4" id="delete-modal-overlay">
          {/* Backdrop / Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
            className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-100 font-sans z-50"
          >
            {/* Close Button top-right */}
            <button
              onClick={onClose}
              disabled={isDeleting}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition disabled:opacity-50"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Header / Red Banner Alert Accent */}
            <div className="bg-rose-50/50 p-6 pb-4 border-b border-rose-100/50 flex gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 shadow-sm shadow-rose-100/60 animate-pulse">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-rose-900 font-sans tracking-tight">
                  Permanent Deletion Warning
                </h3>
                <p className="text-xs text-rose-700/80 leading-relaxed font-sans">
                  This action cannot be undone. All database records, line items, and audit trails for this document will be lost.
                </p>
              </div>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Document Info Card */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 space-y-2">
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-sans tracking-wider font-semibold">Document Type</span>
                    <span className={`font-bold inline-flex items-center gap-1.5 px-2 py-0.5 mt-1 rounded text-[11px] ${
                      documentType === 'INVOICE' 
                        ? 'bg-slate-900 text-white font-mono' 
                        : 'bg-blue-50 text-blue-700 font-sans'
                    }`}>
                      {docTypeName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-sans tracking-wider font-semibold">Document No.</span>
                    <span className="font-bold text-slate-800 text-[13px] block mt-1 select-all">{documentNumber}</span>
                  </div>
                </div>

                <div className="border-t border-slate-200/50 pt-2 text-xs">
                  <span className="text-slate-400 block text-[10px] uppercase tracking-wider font-semibold">Client / Customer</span>
                  <p className="font-medium text-slate-700 mt-1 truncate">{customerName || 'Walk-In Customer'}</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isDeleting}
                  className="w-full px-4 py-2.5 bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-xl text-sm font-semibold transition active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  Keep Document
                </button>
                <button
                  type="submit"
                  disabled={isDeleting}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-rose-100 transition duration-200 cursor-pointer ${
                    isDeleting
                      ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60 shadow-none'
                      : 'bg-rose-600 text-white hover:bg-rose-700 active:scale-95'
                  }`}
                >
                  <Trash2 className="h-4 w-4 shrink-0" />
                  {isDeleting ? 'Deleting...' : 'Permanently Delete'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
