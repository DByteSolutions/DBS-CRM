'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, X, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CheckOutModalProps {
  isOpen: boolean;
  isBusy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function CheckOutModal({
  isOpen,
  isBusy,
  error,
  onCancel,
  onConfirm,
}: CheckOutModalProps) {
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  // Focus confirm button when modal opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => confirmBtnRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) onCancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, isBusy, onCancel]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm"
        onClick={() => { if (!isBusy) onCancel(); }}
      />

      {/* Dialog surface */}
      <div className="relative z-10 w-full max-w-[400px] rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-700 p-6 flex flex-col items-center gap-4 animate-in fade-in zoom-in-95 duration-200">
        {/* Close button */}
        <button
          type="button"
          onClick={onCancel}
          disabled={isBusy}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Icon */}
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/40">
          <LogOut className="w-7 h-7 text-rose-500" />
        </div>

        {/* Content */}
        <div className="text-center space-y-1">
          <h2
            id="checkout-modal-title"
            className="text-[17px] font-bold text-slate-900 dark:text-slate-100"
          >
            Confirm Check Out
          </h2>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Are you sure you want to check out for today?
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Your check-out time will be recorded, and your attendance will be processed
            according to company policy.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="w-full flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Buttons */}
        <div className="flex w-full gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className={cn(
              'flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-all',
              isBusy
                ? 'bg-blue-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.98]'
            )}
          >
            {isBusy ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
                Processing…
              </span>
            ) : (
              <span className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                <LogOut className="w-4 h-4 shrink-0" />
                Confirm Check Out
              </span>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
