import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { Check, Download, Moon, Sun, Trash2, Upload } from 'lucide-react';
import { AuthProfile } from '../lib/auth';
import { flattenTransactions } from '../lib/storage';
import { AppState } from '../types';
import { SecurityCard } from './SecurityCard';
import { PALETTES, PaletteKey } from './ThemeControls';

interface DataViewProps {
  state: AppState;
  profile: AuthProfile;
  palette: PaletteKey;
  isDark: boolean;
  isPasswordProvider: boolean;
  onUpdateProfile: (next: AuthProfile, message: string) => void;
  onSignOut: () => void;
  onSelectPalette: (palette: PaletteKey) => void;
  onToggleDark: () => void;
  onImportJson: (text: string) => { ok: boolean; message: string };
  onExportJson: () => void;
  onResetAll: () => void;
}

export function DataView({
  state,
  profile,
  palette,
  isDark,
  isPasswordProvider,
  onUpdateProfile,
  onSignOut,
  onSelectPalette,
  onToggleDark,
  onImportJson,
  onExportJson,
  onResetAll,
}: DataViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const stats = useMemo(() => {
    const txCount = flattenTransactions(state).length;
    const goalCount = state.meta.goals.length;
    const debtCount = state.meta.debts.length;
    const budgetCount = Object.keys(state.meta.budgets).length;
    const dayCount = Object.values(state.days).reduce(
      (sum, monthObj) =>
        sum + Object.values(monthObj).filter((list) => list.length > 0).length,
      0
    );
    return { txCount, goalCount, debtCount, budgetCount, dayCount };
  }, [state]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      onImportJson(content);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--fg)]">
          Données &amp; Sécurité
        </h1>
        <p className="mt-0.5 text-sm text-[var(--mute)]">
          Gère ton profil synchronisé, la sécurité du compte, les thèmes et tes sauvegardes JSON.
        </p>
      </div>

      {/* Compte synchronisé & Sécurité */}
      <SecurityCard
        profile={profile}
        isPasswordProvider={isPasswordProvider}
        onUpdateProfile={onUpdateProfile}
        onSignOut={onSignOut}
      />

      {/* Galerie de thèmes */}
      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)]">Apparence</h2>
            <p className="mt-0.5 text-xs text-[var(--mute)]">
              10 palettes de couleurs disponibles en mode clair et sombre.
            </p>
          </div>

          <div className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => isDark && onToggleDark()}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                !isDark
                  ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
                  : 'text-[var(--mute)] hover:text-[var(--fg)]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" strokeWidth={2} />
              Clair
            </button>
            <button
              type="button"
              onClick={() => !isDark && onToggleDark()}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                isDark
                  ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
                  : 'text-[var(--mute)] hover:text-[var(--fg)]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" strokeWidth={2} />
              Sombre
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {PALETTES.map((p) => {
            const selected = p.key === palette;
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectPalette(p.key)}
                className={`group flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition-all ${
                  selected
                    ? 'border-[var(--navy)] bg-[var(--navy-soft)]'
                    : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div
                  className="h-9 w-full rounded-xl flex items-center justify-end px-2 transition-transform group-hover:scale-[1.01]"
                  style={{
                    background: `linear-gradient(135deg, ${p.swatchFrom} 0%, ${p.swatchTo} 100%)`,
                  }}
                >
                  {selected && <Check className="w-4 h-4 text-white" strokeWidth={2.75} />}
                </div>
                <span className="text-xs font-semibold text-[var(--fg)]">{p.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Résumé du stockage local */}
      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--fg)]">Contenu de ton compte</h2>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 sm:p-4">
            <div className="text-xs text-[var(--mute)]">Opérations</div>
            <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--fg)]">
              {stats.txCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 sm:p-4">
            <div className="text-xs text-[var(--mute)]">Objectifs</div>
            <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--fg)]">
              {stats.goalCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 sm:p-4">
            <div className="text-xs text-[var(--mute)]">Budgets</div>
            <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--fg)]">
              {stats.budgetCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 sm:p-4">
            <div className="text-xs text-[var(--mute)]">Dettes</div>
            <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--fg)]">
              {stats.debtCount}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[var(--surface-subtle)] p-3.5 sm:p-4 flex items-center justify-between sm:block">
            <div className="text-xs text-[var(--mute)]">Jours planifiés</div>
            <div className="sm:mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--fg)]">
              {stats.dayCount}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <section className="rounded-2xl sm:rounded-3xl card-elevated p-3.5 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-[var(--fg)]">Importer</h2>
            <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-[var(--mute)] leading-relaxed">
              Choisis <span className="font-medium text-[var(--fg)]">donnees-2026.json</span> ou une
              sauvegarde pour fusionner ton historique.
            </p>
          </div>
          <div className="mt-4 sm:mt-5">
            <input
              ref={fileRef}
              id="imp"
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-[var(--fg)] transition-colors hover:bg-[var(--surface-subtle)] min-h-[40px] sm:min-h-[42px]"
            >
              <Upload className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={1.75} />
              <span>Importer JSON</span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl sm:rounded-3xl card-elevated p-3.5 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-[var(--fg)]">Sauvegarder</h2>
            <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-[var(--mute)] leading-relaxed">
              Fais une copie chaque fin de mois hors du navigateur.
            </p>
          </div>
          <div className="mt-4 sm:mt-5">
            <button
              type="button"
              onClick={onExportJson}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-[var(--acc)] px-3 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] min-h-[40px] sm:min-h-[42px]"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={2} />
              <span>Télécharger</span>
            </button>
          </div>
        </section>
      </div>

      {/* Réinitialisation */}
      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--fg)]">Effacer mes données</h2>
        <p className="mt-1.5 text-sm text-[var(--mute)]">
          Supprime définitivement les opérations, objectifs, budgets, dettes et plannings de ce
          compte (sur tous tes appareils). Pense à télécharger une sauvegarde avant.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {confirmReset ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--bad)] px-5 py-2 text-sm font-semibold text-white min-h-[40px] whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                Confirmer la suppression
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-full border border-[var(--line)] px-4 py-2 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface-subtle)] min-h-[40px]"
              >
                Annuler
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-5 py-2 text-sm font-medium text-[var(--bad)] hover:border-[var(--bad)] min-h-[40px] whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.75} />
              Tout effacer
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
