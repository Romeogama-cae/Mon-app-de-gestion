import { FormEvent, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, FileDown, Plus, X } from 'lucide-react';
import { AuthProfile } from '../lib/auth';
import {
  DAILY_EXPENSE_TARGET,
  getExpenseStatusMeta,
} from '../lib/expenseStatus';
import { downloadDailyExpensesPdf } from '../lib/pdf';
import {
  flattenTransactions,
  formatDisplayDate,
  formatFC,
  getToday,
} from '../lib/storage';
import { AppState, CATEGORIES, TransactionType } from '../types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';
import { PaletteKey } from './ThemeControls';
import { TransactionIcon } from './TransactionIcon';

interface DailyExpensesCardProps {
  state: AppState;
  profile?: AuthProfile;
  palette?: PaletteKey;
  date: string;
  onSelectDate?: (date: string) => void;
  onAddTx: (entry: {
    d: string;
    t: TransactionType;
    c: string;
    a: number;
    n: string;
  }) => void;
  onDeleteTx: (id: string) => void;
  onClose?: () => void;
  showRecentDays?: boolean;
  hidePdfButton?: boolean;
}

export function DailyExpensesCard({
  state,
  profile,
  palette,
  date,
  onSelectDate,
  onAddTx,
  onDeleteTx,
  onClose,
  showRecentDays = false,
  hidePdfButton = false,
}: DailyExpensesCardProps) {
  const [category, setCategory] = useState<string>(CATEGORIES.dep[0]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const today = getToday();

  const { groupedExpenses, dayTotal, recentDays } = useMemo(() => {
    const all = flattenTransactions(state);
    const deps = all.filter((x) => x.t === 'dep');
    const forDay = deps
      .filter((x) => x.d === date)
      .sort((a, b) => b.id.localeCompare(a.id));
    const total = forDay.reduce((sum, x) => sum + x.a, 0);

    const catMap = new Map<
      string,
      {
        category: string;
        total: number;
        items: typeof forDay;
        notes: string[];
      }
    >();
    for (const item of forDay) {
      const existing = catMap.get(item.c);
      const cleanNote = (item.n || '').trim();
      if (existing) {
        existing.total += item.a;
        existing.items.push(item);
        if (cleanNote && !existing.notes.includes(cleanNote)) {
          existing.notes.push(cleanNote);
        }
      } else {
        catMap.set(item.c, {
          category: item.c,
          total: item.a,
          items: [item],
          notes: cleanNote ? [cleanNote] : [],
        });
      }
    }
    const grouped = Array.from(catMap.values()).sort((a, b) => b.total - a.total);

    const byDay = new Map<string, number>();
    for (const item of deps) {
      byDay.set(item.d, (byDay.get(item.d) || 0) + item.a);
    }
    const recent = Array.from(byDay.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 7)
      .map(([d, sum]) => ({ date: d, total: sum, meta: getExpenseStatusMeta(sum) }));

    return { groupedExpenses: grouped, dayTotal: total, recentDays: recent };
  }, [state, date]);

  const statusMeta = getExpenseStatusMeta(dayTotal);
  const StatusIcon = statusMeta.Icon;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0 || !date) return;
    onAddTx({
      d: date,
      t: 'dep',
      c: category,
      a: numeric,
      n: note.trim(),
    });
    setAmount('');
    setNote('');
  };

  const titleLabel =
    date === today
      ? "Dépenses d'aujourd'hui"
      : `Dépenses du ${formatDisplayDate(date)}`;

  return (
    <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6 space-y-5">
      {/* Header + Live Status Banner */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--fg)]">{titleLabel}</h2>
          <p className="mt-0.5 text-xs text-[var(--mute)]">
            Enregistre tes dépenses de la journée et suis leur état par rapport à{' '}
            {formatFC(DAILY_EXPENSE_TARGET)}.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!hidePdfButton && (
            <button
              type="button"
              onClick={() => void downloadDailyExpensesPdf(state, date, { profile, palette })}
              title="Télécharger le résumé en PDF"
              aria-label="Télécharger le résumé de la journée en PDF"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--navy)] hover:bg-[var(--navy-soft)] transition-colors shrink-0"
            >
              <FileDown className="w-4 h-4" strokeWidth={2} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Fermer"
              aria-label="Fermer le panneau des dépenses du jour"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--fg)] shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Colored Status Strip */}
      <div
        className={`rounded-2xl ${statusMeta.bannerClass} px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/75 dark:bg-white/10 shrink-0"
            style={{ color: 'var(--status-accent)' }}
            aria-hidden="true"
          >
            <StatusIcon className="w-4.5 h-4.5" strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-mono text-lg font-bold tabular-nums leading-none">
                {formatFC(dayTotal)}
              </span>
              <span className="text-xs font-bold uppercase tracking-wide opacity-90">
                · {statusMeta.label}
              </span>
            </div>
            <div className="mt-1 text-[11px] opacity-85">{statusMeta.desc}</div>
          </div>
        </div>

        <div className="sm:w-44 shrink-0 space-y-1">
          <div
            className="relative h-2 w-full rounded-full overflow-visible"
            style={{ backgroundColor: 'var(--status-track)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${statusMeta.barFillPct}%`,
                backgroundColor: 'var(--status-bar)',
              }}
            />
            <span
              className="absolute top-[-3px] bottom-[-3px] w-0.5 rounded-full bg-current opacity-65"
              style={{ left: `${statusMeta.thresholdMarkerPct}%` }}
              title={`Seuil : ${formatFC(DAILY_EXPENSE_TARGET)}`}
              aria-hidden="true"
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums opacity-80">
            <span>0 FC</span>
            <span>{formatFC(DAILY_EXPENSE_TARGET)}</span>
          </div>
        </div>
      </div>

      {/* Quick-Add Expense Form */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
      >
        <div className="col-span-1 sm:col-span-4 flex flex-col gap-1">
          <label
            htmlFor={`daily-cat-${date}`}
            className="text-xs font-medium text-[var(--mute)]"
          >
            Catégorie
          </label>
          <select
            id={`daily-cat-${date}`}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[40px]"
          >
            {CATEGORIES.dep.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-1 sm:col-span-3 flex flex-col gap-1">
          <label
            htmlFor={`daily-amt-${date}`}
            className="text-xs font-medium text-[var(--mute)]"
          >
            Montant (FC)
          </label>
          <input
            id={`daily-amt-${date}`}
            type="number"
            min="1"
            step="any"
            required
            placeholder="Ex. 2500"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--fg)] min-h-[40px]"
          />
        </div>

        <div className="col-span-2 sm:col-span-4 flex flex-col gap-1">
          <label
            htmlFor={`daily-note-${date}`}
            className="text-xs font-medium text-[var(--mute)]"
          >
            Note (optionnel)
          </label>
          <input
            id={`daily-note-${date}`}
            type="text"
            placeholder="Ex. Repas, transport"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[40px]"
          />
        </div>

        <div className="col-span-2 sm:col-span-1 flex">
          <button
            type="submit"
            title="Enregistrer la dépense du jour"
            aria-label="Enregistrer la dépense du jour"
            className="w-full sm:w-10 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--acc)] text-[var(--acc-fg)] hover:bg-[var(--acc-hover)] transition-colors shrink-0"
          >
            <Plus className="w-4 h-4 sm:hidden" strokeWidth={2.5} />
            <Check className="w-4 h-4 hidden sm:block" strokeWidth={2.5} />
            <span className="text-xs font-semibold sm:hidden">Ajouter</span>
          </button>
        </div>
      </form>

      {/* Day's Expense List (grouped & summed per category) */}
      <div>
        {groupedExpenses.length === 0 ? (
          <p className="text-xs text-[var(--mute)]">
            Aucune dépense enregistrée pour ce jour.
          </p>
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {groupedExpenses.map((group) => {
              const isMulti = group.items.length > 1;
              const isExpanded = Boolean(expandedCats[group.category]);
              const singleItem = group.items[0];
              return (
                <div key={group.category} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <TransactionIcon type="dep" size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-1.5 text-sm font-medium text-[var(--fg)]">
                          <span className="truncate">{group.category}</span>
                          {isMulti && (
                            <span className="font-mono text-[11px] font-semibold text-[var(--mute)] shrink-0">
                              ×{group.items.length}
                            </span>
                          )}
                        </div>
                        {group.notes.length > 0 && (
                          <div className="text-xs text-[var(--mute)] truncate">
                            {group.notes.join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-semibold tabular-nums text-[var(--fg)]">
                        −{formatFC(group.total)}
                      </span>
                      {isMulti ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCats((prev) => ({
                              ...prev,
                              [group.category]: !prev[group.category],
                            }))
                          }
                          aria-expanded={isExpanded}
                          title={isExpanded ? 'Masquer le détail' : 'Voir le détail'}
                          aria-label={
                            isExpanded
                              ? `Masquer le détail pour ${group.category}`
                              : `Voir le détail pour ${group.category}`
                          }
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" strokeWidth={2} />
                          ) : (
                            <ChevronDown className="w-4 h-4" strokeWidth={2} />
                          )}
                        </button>
                      ) : (
                        <ConfirmDeleteButton
                          ariaLabel={`Supprimer ${singleItem.c}`}
                          onConfirm={() => onDeleteTx(singleItem.id)}
                        />
                      )}
                    </div>
                  </div>

                  {isMulti && isExpanded && (
                    <div className="mt-2 ml-11 space-y-1.5 rounded-xl bg-[var(--surface-subtle)] p-2.5">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-[var(--mute)] truncate">
                            {item.n || group.category}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-semibold tabular-nums text-[var(--fg)]">
                              −{formatFC(item.a)}
                            </span>
                            <ConfirmDeleteButton
                              ariaLabel={`Supprimer ${item.c}`}
                              onConfirm={() => onDeleteTx(item.id)}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Days Expense Status History */}
      {showRecentDays && recentDays.length > 0 && (
        <div className="border-t border-[var(--line)] pt-4 space-y-2.5">
          <div className="text-xs font-semibold text-[var(--mute)]">
            État des derniers jours
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
            {recentDays.map((entry) => {
              const selected = entry.date === date;
              return (
                <button
                  key={entry.date}
                  type="button"
                  onClick={() => onSelectDate?.(entry.date)}
                  disabled={!onSelectDate}
                  className={`flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 rounded-xl border px-3 py-2 text-left transition-colors min-w-0 ${
                    selected
                      ? 'border-[var(--navy)] bg-[var(--navy-soft)]'
                      : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]'
                  } ${onSelectDate ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  <div className="min-w-0 w-full sm:w-auto">
                    <div className="text-xs font-semibold text-[var(--fg)] truncate">
                      {entry.date === today ? "Aujourd'hui" : formatDisplayDate(entry.date)}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--mute)]">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: entry.meta.dotColor }}
                        aria-hidden="true"
                      />
                      <span className="font-medium truncate">{entry.meta.label}</span>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-[var(--fg)] shrink-0 whitespace-nowrap">
                    {formatFC(entry.total)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
