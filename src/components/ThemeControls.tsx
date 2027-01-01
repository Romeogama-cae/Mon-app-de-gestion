import { Check, Moon, Palette, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type PaletteKey =
  | 'emerald'
  | 'blue'
  | 'cyan'
  | 'ocean'
  | 'red'
  | 'coral'
  | 'yellow'
  | 'orange'
  | 'berry'
  | 'slate';

export const PALETTES: {
  key: PaletteKey;
  label: string;
  swatchFrom: string;
  swatchTo: string;
}[] = [
  { key: 'emerald', label: 'Émeraude', swatchFrom: '#0e4a31', swatchTo: '#2c9c6b' },
  { key: 'blue', label: 'Bleu', swatchFrom: '#173791', swatchTo: '#3b82f6' },
  { key: 'cyan', label: 'Ciel', swatchFrom: '#094f63', swatchTo: '#22b2d4' },
  { key: 'ocean', label: 'Indigo', swatchFrom: '#1d1870', swatchTo: '#635ee0' },
  { key: 'red', label: 'Rouge', swatchFrom: '#75111b', swatchTo: '#e04f5c' },
  { key: 'coral', label: 'Corail', swatchFrom: '#872618', swatchTo: '#eb6d57' },
  { key: 'yellow', label: 'Jaune', swatchFrom: '#7a5500', swatchTo: '#e5b017' },
  { key: 'orange', label: 'Orange', swatchFrom: '#873703', swatchTo: '#f08424' },
  { key: 'berry', label: 'Prune', swatchFrom: '#4e143a', swatchTo: '#c0569a' },
  { key: 'slate', label: 'Ardoise', swatchFrom: '#111827', swatchTo: '#64748b' },
];

export const VALID_PALETTE_KEYS: PaletteKey[] = PALETTES.map((p) => p.key);

interface ThemeControlsProps {
  isDark: boolean;
  onToggleDark: () => void;
  palette: PaletteKey;
  onSelectPalette: (palette: PaletteKey) => void;
  compact?: boolean;
}

export function ThemeControls({
  isDark,
  onToggleDark,
  palette,
  onSelectPalette,
  compact = false,
}: ThemeControlsProps) {
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const currentPalette = PALETTES.find((p) => p.key === palette) || PALETTES[0];

  if (compact) {
    return (
      <div className="relative flex items-center gap-1.5" ref={popoverRef}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Choisir le thème de couleurs"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] pl-2.5 pr-3 text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors h-9 whitespace-nowrap"
        >
          <span
            className="h-3.5 w-3.5 rounded-full shrink-0"
            style={{
              background: `linear-gradient(135deg, ${currentPalette.swatchFrom}, ${currentPalette.swatchTo})`,
            }}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{currentPalette.label}</span>
          <Palette className="w-3.5 h-3.5 text-[var(--mute)] sm:hidden" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={onToggleDark}
          aria-label={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
          className="inline-flex items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors h-9 w-9 shrink-0"
        >
          {isDark ? (
            <Sun className="w-4 h-4" strokeWidth={1.75} />
          ) : (
            <Moon className="w-4 h-4" strokeWidth={1.75} />
          )}
        </button>

        {open && (
          <div className="absolute right-0 top-11 z-40 w-64 rounded-2xl card-elevated p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--fg)]">Apparence</span>
              <div className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] p-0.5">
                <button
                  type="button"
                  onClick={() => isDark && onToggleDark()}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    !isDark
                      ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
                      : 'text-[var(--mute)] hover:text-[var(--fg)]'
                  }`}
                >
                  <Sun className="w-3 h-3" strokeWidth={2} />
                  Clair
                </button>
                <button
                  type="button"
                  onClick={() => !isDark && onToggleDark()}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    isDark
                      ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
                      : 'text-[var(--mute)] hover:text-[var(--fg)]'
                  }`}
                >
                  <Moon className="w-3 h-3" strokeWidth={2} />
                  Sombre
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {PALETTES.map((p) => {
                const selected = p.key === palette;
                return (
                  <button
                    key={p.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      onSelectPalette(p.key);
                      setOpen(false);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-[var(--navy)] bg-[var(--navy-soft)] text-[var(--fg)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${p.swatchFrom}, ${p.swatchTo})`,
                        }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{p.label}</span>
                    </span>
                    {selected && (
                      <Check className="w-3.5 h-3.5 text-[var(--navy)] shrink-0" strokeWidth={2.5} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-medium text-[var(--mute)]">Couleur</span>
        <span className="text-[11px] font-medium text-[var(--fg)]">{currentPalette.label}</span>
      </div>

      <div className="grid grid-cols-5 gap-2 px-1">
        {PALETTES.map((p) => {
          const selected = p.key === palette;
          return (
            <button
              key={p.key}
              type="button"
              title={p.label}
              aria-label={`Palette ${p.label}`}
              aria-pressed={selected}
              onClick={() => onSelectPalette(p.key)}
              className={`h-6 w-6 rounded-full transition-transform flex items-center justify-center ${
                selected
                  ? 'scale-110 ring-2 ring-offset-2 ring-[var(--navy)] ring-offset-[var(--sidebar)]'
                  : 'hover:scale-110'
              }`}
              style={{
                background: `linear-gradient(135deg, ${p.swatchFrom}, ${p.swatchTo})`,
              }}
            >
              {selected && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-full bg-[var(--surface-subtle)] p-0.5">
        <button
          type="button"
          onClick={() => isDark && onToggleDark()}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            !isDark
              ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
              : 'text-[var(--mute)] hover:text-[var(--fg)]'
          }`}
        >
          <Sun className="w-3.5 h-3.5" strokeWidth={1.9} />
          Clair
        </button>
        <button
          type="button"
          onClick={() => !isDark && onToggleDark()}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            isDark
              ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
              : 'text-[var(--mute)] hover:text-[var(--fg)]'
          }`}
        >
          <Moon className="w-3.5 h-3.5" strokeWidth={1.9} />
          Sombre
        </button>
      </div>
    </div>
  );
}
