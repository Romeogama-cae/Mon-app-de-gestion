import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';

interface ConfirmDeleteButtonProps {
  onConfirm: () => void;
  ariaLabel?: string;
  confirmText?: string;
}

export function ConfirmDeleteButton({
  onConfirm,
  ariaLabel = 'Supprimer',
  confirmText = 'Sûr ?',
}: ConfirmDeleteButtonProps) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        onConfirm();
      }}
      title={armed ? confirmText : ariaLabel}
      aria-label={armed ? `Confirmer : ${ariaLabel}` : ariaLabel}
      className={`inline-flex items-center justify-center rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
        armed
          ? 'border-[var(--bad)] bg-[var(--bad)] text-white px-2.5'
          : 'border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--bad)] hover:border-[var(--bad)] w-9'
      }`}
    >
      {armed ? confirmText : <Trash2 className="w-4 h-4" strokeWidth={1.75} />}
    </button>
  );
}
