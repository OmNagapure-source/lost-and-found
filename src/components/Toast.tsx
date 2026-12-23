import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 w-[calc(100%-24px)] max-w-md pointer-events-none"
    >
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === 'success'
            ? 'bg-sage-50/95 text-sage-700 border-sage-100'
            : toast.tone === 'error'
              ? 'bg-coral-50/95 text-coral-700 border-coral-200'
              : 'bg-white/95 text-ink border-line';
        const Icon =
          toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-[var(--shadow-float)] backdrop-blur-md animate-fade-up ${toneClasses}`}
          >
            <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <p className="text-sm font-medium leading-snug flex-1 break-words">{toast.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss message"
              className="min-w-[36px] min-h-[36px] -mr-1 rounded-xl flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
