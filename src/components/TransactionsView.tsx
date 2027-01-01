import { FormEvent, useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import {
  flattenTransactions,
  formatDisplayDate,
  formatFC,
  getToday,
  sumAmount,
} from '../lib/storage';
import {
  AppState,
  CATEGORIES,
  TransactionTarget,
  TransactionType,
  TX_TYPE_LABELS,
} from '../types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';
import { SavingsAllocationModal } from './SavingsAllocationModal';
import { TransactionIcon, TX_ICON_MAP } from './TransactionIcon';

interface TransactionsViewProps {
  state: AppState;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  onAdd: (entry: {
    d: string;
    t: TransactionType;
    c: string;
    a: number;
    n: string;
    target?: TransactionTarget;
  }) => void;
  onDelete: (id: string) => void;
}

const TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: 'dep', label: 'Dépense' },
  { value: 'rev', label: 'Revenu' },
  { value: 'epa', label: 'Épargne' },
  { value: 'emp', label: 'Emprunt' },
];

export function TransactionsView({
  state,
  searchQuery: externalSearch,
  onSearchQueryChange,
  onAdd,
  onDelete,
}: TransactionsViewProps) {
  const [type, setType] = useState<TransactionType>('dep');
  const [category, setCategory] = useState<string>(CATEGORIES.dep[0]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getToday());
  const [note, setNote] = useState('');
  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [localSearch, setLocalSearch] = useState('');
  const searchQuery = externalSearch !== undefined ? externalSearch : localSearch;
  const setSearchQuery = onSearchQueryChange || setLocalSearch;
  const [showAll, setShowAll] = useState(false);
  const [pendingSavings, setPendingSavings] = useState<{
    d: string;
    c: string;
    a: number;
    n: string;
  } | null>(null);

  const unpaidMyDebts = useMemo(
    () => state.meta.debts.filter((d) => d.dir === 'je' && d.a - d.paid > 0),
    [state.meta.debts]
  );

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setCategory(CATEGORIES[next][0]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0 || !date) return;

    if (type === 'epa') {
      // Always ask whether savings should repay a debt, go to a goal, or stay free
      setPendingSavings({
        d: date,
        c: category,
        a: numeric,
        n: note.trim(),
      });
      return;
    }

    onAdd({
      d: date,
      t: type,
      c: category,
      a: numeric,
      n: note.trim(),
    });
    setAmount('');
    setNote('');
  };

  const handleConfirmSavingsAllocation = (target: TransactionTarget, autoNote?: string) => {
    if (!pendingSavings) return;
    const finalNote = pendingSavings.n
      ? autoNote
        ? `${pendingSavings.n} · ${autoNote}`
        : pendingSavings.n
      : autoNote || '';
    onAdd({
      d: pendingSavings.d,
      t: 'epa',
      c: pendingSavings.c,
      a: pendingSavings.a,
      n: finalNote,
      target,
    });
    setPendingSavings(null);
    setAmount('');
    setNote('');
  };

  const { filtered, totalCount, filteredRev, filteredDep } = useMemo(() => {
    const all = flattenTransactions(state).sort(
      (a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id)
    );
    const q = searchQuery.trim().toLowerCase();
    const list = all.filter((item) => {
      if (filterType !== 'all' && item.t !== filterType) return false;
      if (q) {
        const hay = `${item.c} ${item.n || ''} ${item.d}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return {
      filtered: list,
      totalCount: all.length,
      filteredRev: sumAmount(list, (x) => x.t === 'rev'),
      filteredDep: sumAmount(list, (x) => x.t === 'dep'),
    };
  }, [state, filterType, searchQuery]);

  const visible = showAll ? filtered : filtered.slice(0, 30);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--navy)]">
          Saisir
        </h1>
        <p className="mt-1 text-sm text-[var(--mute)]">
          Enregistre un mouvement d&apos;argent en quelques secondes.
        </p>
      </div>

      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <h2 className="text-base font-semibold text-[var(--fg)]">Nouvelle opération</h2>
            <span className="text-xs font-medium text-[var(--mute)]">
              · {TX_TYPE_LABELS[type]}
            </span>
          </div>

          {/* Segmented icon type switcher */}
          <div
            role="group"
            aria-label="Type d'opération"
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--surface-subtle)] p-1"
          >
            {TYPE_OPTIONS.map((opt) => {
              const active = type === opt.value;
              const Icon = TX_ICON_MAP[opt.value].Icon;
              return (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={active}
                  onClick={() => handleTypeChange(opt.value)}
                  className={`inline-flex h-9 w-10 items-center justify-center rounded-lg transition-colors ${
                    active
                      ? 'bg-[var(--surface)] shadow-xs'
                      : 'text-[var(--mute)] hover:text-[var(--fg)]'
                  }`}
                  style={active ? { color: TX_ICON_MAP[opt.value].color } : undefined}
                >
                  <Icon className="w-4 h-4" strokeWidth={2.2} />
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="t-cat" className="text-xs font-medium text-[var(--mute)]">
              Catégorie
            </label>
            <select
              id="t-cat"
              aria-label="Catégorie"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            >
              {CATEGORIES[type].map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="t-amt" className="text-xs font-medium text-[var(--mute)]">
              Montant (FC)
            </label>
            <input
              id="t-amt"
              type="number"
              min="1"
              step="any"
              required
              placeholder="Ex. 15000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="t-date" className="text-xs font-medium text-[var(--mute)]">
              Date
            </label>
            <input
              id="t-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="t-note" className="text-xs font-medium text-[var(--mute)]">
              Note (optionnel)
            </label>
            <input
              id="t-note"
              type="text"
              placeholder="Précision utile"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--acc)] px-6 py-2.5 text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] min-h-[42px] whitespace-nowrap"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              Enregistrer
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Dernières opérations
            </h2>
            {totalCount > 0 && (
              <p className="mt-0.5 text-xs font-mono tabular-nums text-[var(--mute)]">
                {filtered.length} résultat{filtered.length > 1 ? 's' : ''}
                {filteredRev > 0 ? ` · +${formatFC(filteredRev)}` : ''}
                {filteredDep > 0 ? ` · −${formatFC(filteredDep)}` : ''}
              </p>
            )}
          </div>

          {totalCount > 0 && (
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <div className="relative min-w-0">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--mute)]"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  aria-label="Rechercher une opération"
                  placeholder="Rechercher…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full sm:w-48 rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-8 pr-2.5 py-1.5 text-xs text-[var(--fg)] min-h-[38px]"
                />
              </div>
              <select
                aria-label="Filtrer par type"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as 'all' | TransactionType)}
                className="w-full sm:w-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[var(--fg)] min-h-[38px]"
              >
                <option value="all">Tous les types</option>
                <option value="dep">Dépenses</option>
                <option value="rev">Revenus</option>
                <option value="epa">Épargne</option>
                <option value="emp">Emprunts</option>
              </select>
            </div>
          )}
        </div>

        {visible.length === 0 ? (
          <p className="mt-5 text-sm text-[var(--mute)]">
            {totalCount === 0
              ? 'Aucune opération enregistrée.'
              : 'Aucune opération ne correspond à ce filtre.'}
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[var(--line)]">
            {visible.map((tx) => {
              const isPositive = tx.t === 'rev' || tx.t === 'emp';
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0 rounded-lg px-2 -mx-2 hover:bg-[var(--surface-subtle)] transition-colors"
                >
                  <TransactionIcon type={tx.t} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[var(--fg)] break-words">
                      {tx.c}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--mute)] break-words">
                      {formatDisplayDate(tx.d)}
                      {tx.n ? ` · ${tx.n}` : ''}
                    </div>
                  </div>
                  <div
                    className={`font-mono text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                      tx.t === 'rev'
                        ? 'text-[var(--ok)]'
                        : tx.t === 'epa'
                          ? 'text-[var(--navy)]'
                          : 'text-[var(--fg)]'
                    }`}
                  >
                    {isPositive ? '+' : '−'}
                    {formatFC(tx.a)}
                  </div>
                  <ConfirmDeleteButton
                    ariaLabel={`Supprimer ${tx.c} du ${tx.d}`}
                    onConfirm={() => onDelete(tx.id)}
                  />
                </div>
              );
            })}
          </div>
        )}

        {filtered.length > 30 && (
          <div className="mt-4 border-t border-[var(--line)] pt-3 text-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs font-semibold text-[var(--navy)] hover:underline"
            >
              {showAll
                ? 'Afficher les 30 dernières'
                : `Voir les ${filtered.length} opérations`}
            </button>
          </div>
        )}
      </section>

      <SavingsAllocationModal
        open={pendingSavings !== null}
        amount={pendingSavings?.a || 0}
        debts={unpaidMyDebts}
        goals={state.meta.goals}
        onConfirm={handleConfirmSavingsAllocation}
        onCancel={() => setPendingSavings(null)}
      />
    </div>
  );
}
