import { useEffect } from 'react';
import { Check, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  kind?: 'ok' | 'bad';
}

interface ToastProps {
  message: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl card-elevated px-4 py-2.5 text-sm font-medium text-[var(--fg)] max-w-xs"
    >
      <Check
        className={`w-4 h-4 shrink-0 ${
          message.kind === 'bad' ? 'text-[var(--bad)]' : 'text-[var(--ok)]'
        }`}
        strokeWidth={2.25}
      />
      <span className="truncate">{message.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fermer la notification"
        className="ml-1 text-[var(--mute)] hover:text-[var(--fg)] shrink-0"
      >
        <X className="w-3.5 h-3.5" strokeWidth={2} />
      </button>
    </div>
  );
}
