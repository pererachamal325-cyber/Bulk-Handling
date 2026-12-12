import React from 'react';
import type { ConfirmDialogConfig } from '../types';

interface ConfirmModalProps {
  config: ConfirmDialogConfig | null;
  onClose: () => void;
  onError?: (err: unknown) => void;
}

const VARIANT_CLASSES: Record<NonNullable<ConfirmDialogConfig['headerVariant']>, string> = {
  indigo: 'bg-indigo-600 text-white hover:bg-indigo-700',
  emerald: 'bg-emerald-600 text-white hover:bg-emerald-700',
  amber: 'bg-amber-600 text-white hover:bg-amber-700',
  rose: 'bg-rose-600 text-white hover:bg-rose-700',
};

const HEADER_CLASSES: Record<NonNullable<ConfirmDialogConfig['headerVariant']>, string> = {
  indigo: 'bg-indigo-600 text-white',
  emerald: 'bg-emerald-600 text-white',
  amber: 'bg-amber-600 text-white',
  rose: 'bg-rose-600 text-white',
};

export const ConfirmModal: React.FC<ConfirmModalProps> = ({ config, onClose, onError }) => {
  if (!config) return null;

  const variant = config.headerVariant ?? 'indigo';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden animate-pop">
        <div className={`px-4 py-3 font-semibold text-sm ${HEADER_CLASSES[variant]}`}>
          <span id="confirm-modal-title">{config.title}</span>
        </div>

        <div className="p-4 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{config.message}</p>

          {config.details && config.details.length > 0 && (
            <div className="bg-slate-50 dark:bg-slate-950 rounded-lg p-3 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
              {config.details.map(([label, value], idx) => (
                <div key={`${label}-${idx}`} className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">{label}</span>
                  <span className="font-semibold text-right text-slate-900 dark:text-slate-100 tabular-nums font-mono">
                    {String(value)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] py-2 px-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold text-xs transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const cb = config.onConfirm;
                onClose();
                Promise.resolve(cb()).catch((err) => {
                  if (onError) {
                    onError(err);
                  } else {
                    console.error(err);
                  }
                });
              }}
              className={`min-h-[40px] py-2 px-4 rounded-lg font-semibold text-xs transition-colors whitespace-nowrap ${VARIANT_CLASSES[variant]}`}
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
