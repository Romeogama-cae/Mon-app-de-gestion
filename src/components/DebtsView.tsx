import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Check,
  X,
} from 'lucide-react';
import { formatDisplayDate, formatFC, getToday } from '../lib/storage';
import { AppState, DebtDirection } from '../types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface DebtsViewProps {
  state: AppState;
  onAddDebt: (debt: {
    dir: DebtDirection;
    name: string;
    a: number;
    due: string;
    why: string;
  }) => void;
  onPayDebt: (id: string, amount: number, useSavings?: boolean) => void;
  onFlipDebt: (id: string) => void;
  onDeleteDebt: (id: string) => void;
}

type DebtFilter = 'all' | 'je' | 'on' | 'settled';

export function DebtsView({
  state,
  onAddDebt,
  onPayDebt,
  onFlipDebt,
  onDeleteDebt,
}: DebtsViewProps) {
  const today = getToday();

  const [dir, setDir] = useState<DebtDirection>('je');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState('');
  const [why, setWhy] = useState('');
  const [filter, setFilter] = useState<DebtFilter>('all');

  const [payingId, setPayingId] = useState<string | null>(null);
  const [payValue, setPayValue] = useState('');
  const [payUseSavings, setPayUseSavings] = useState(true);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!name.trim() || !Number.isFinite(numeric) || numeric <= 0 || !due) return;
    onAddDebt({
      dir,
      name: name.trim(),
      a: numeric,
      due,
      why: why.trim(),
    });
    setName('');
    setAmount('');
    setDue('');
    setWhy('');
  };

  const handlePaySubmit = (id: string, dir: DebtDirection) => {
    const val = Number(payValue);
    if (!Number.isFinite(val) || val <= 0) return;
    onPayDebt(id, val, dir === 'je' ? payUseSavings : false);
    setPayValue('');
    setPayingId(null);
  };

  const owedByMe = state.meta.debts
    .filter((d) => d.dir === 'je' && d.a - d.paid > 0)
    .reduce((s, d) => s + (d.a - d.paid), 0);
  const owedToMe = state.meta.debts
    .filter((d) => d.dir === 'on' && d.a - d.paid > 0)
    .reduce((s, d) => s + (d.a - d.paid), 0);

  const filteredDebts = useMemo(() => {
    return state.meta.debts.filter((d) => {
      const settled = d.a - d.paid <= 0;
      if (filter === 'settled') return settled;
      if (filter === 'je') return d.dir === 'je' && !settled;
      if (filter === 'on') return d.dir === 'on' && !settled;
      return true;
    });
  }, [state.meta.debts, filter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--navy)]">
          Dettes
        </h1>
        <p className="mt-1 text-sm text-[var(--mute)]">
          Garde une trace claire de ce que tu dois et de ce qu&apos;on te doit.
        </p>
      </div>

      {state.meta.debts.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:gap-3.5">
          <div
            className="rounded-2xl border border-[var(--line)] p-3.5 sm:p-5 min-w-0"
            style={{ backgroundColor: 'var(--bad-soft)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="text-[11px] sm:text-xs font-medium leading-tight text-[var(--mute)]">
              Total que je dois
            </div>
            <div
              className={`mt-1.5 sm:mt-2 font-mono text-base sm:text-2xl font-semibold tabular-nums break-words ${
                owedByMe > 0 ? 'text-[var(--bad)]' : 'text-[var(--ok)]'
              }`}
            >
              {formatFC(owedByMe)}
            </div>
          </div>
          <div
            className="rounded-2xl border border-[var(--line)] p-3.5 sm:p-5 min-w-0"
            style={{ backgroundColor: 'var(--ok-soft)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="text-[11px] sm:text-xs font-medium leading-tight text-[var(--mute)]">
              Total qu&apos;on me doit
            </div>
            <div
              className={`mt-1.5 sm:mt-2 font-mono text-base sm:text-2xl font-semibold tabular-nums break-words ${
                owedToMe > 0 ? 'text-[var(--ok)]' : 'text-[var(--fg)]'
              }`}
            >
              {formatFC(owedToMe)}
            </div>
          </div>
        </div>
      )}

      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--fg)]">Dettes et créances</h2>
          {state.meta.debts.length > 0 && (
            <div
              role="group"
              aria-label="Filtrer les dettes"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[var(--surface-subtle)] p-1"
            >
              {(
                [
                  { id: 'all', label: 'Toutes' },
                  { id: 'je', label: 'Je dois' },
                  { id: 'on', label: 'On me doit' },
                  { id: 'settled', label: 'Réglées' },
                ] as { id: DebtFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={filter === item.id}
                  onClick={() => setFilter(item.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    filter === item.id
                      ? 'bg-[var(--surface)] text-[var(--navy)] shadow-xs'
                      : 'text-[var(--mute)] hover:text-[var(--fg)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredDebts.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--mute)]">
            {state.meta.debts.length === 0
              ? 'Aucune dette enregistrée.'
              : 'Aucun élément dans ce filtre.'}
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[var(--line)]">
            {filteredDebts.map((d) => {
              const remaining = d.a - d.paid;
              const settled = remaining <= 0;
              const overdue = !settled && d.due < today;
              const isPaying = payingId === d.id;

              return (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0"
                >
                  <span
                    title={d.dir === 'je' ? 'Je dois' : 'On me doit'}
                    aria-label={d.dir === 'je' ? 'Je dois' : 'On me doit'}
                    role="img"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: d.dir === 'je' ? 'var(--bad-soft)' : 'var(--ok-soft)',
                      color: d.dir === 'je' ? 'var(--bad)' : 'var(--ok)',
                    }}
                  >
                    {d.dir === 'je' ? (
                      <ArrowUpRight className="w-4 h-4" strokeWidth={2.1} />
                    ) : (
                      <ArrowDownLeft className="w-4 h-4" strokeWidth={2.1} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="text-sm font-semibold text-[var(--fg)] break-words">
                      {d.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--mute)] break-words">
                      {d.why ? `${d.why} · ` : ''}échéance {formatDisplayDate(d.due)}
                      {d.paid > 0 && !settled ? ` · payé ${formatFC(d.paid)}` : ''}
                      {overdue ? (
                        <span className="text-[var(--bad)] font-semibold"> · En retard</span>
                      ) : null}
                    </div>
                  </div>

                  <div
                    className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                      settled
                        ? 'text-[var(--ok)]'
                        : overdue
                          ? 'text-[var(--bad)]'
                          : 'text-[var(--fg)]'
                    }`}
                  >
                    {settled ? 'Réglé' : formatFC(remaining)}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!settled && (
                      <>
                        {isPaying ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handlePaySubmit(d.id, d.dir);
                            }}
                            className="flex flex-wrap items-center gap-1.5"
                          >
                            <input
                              type="number"
                              min="1"
                              step="any"
                              autoFocus
                              placeholder={d.dir === 'on' ? 'Reçu' : 'Payé'}
                              value={payValue}
                              onChange={(e) => setPayValue(e.target.value)}
                              className="w-28 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--fg)] min-h-[36px]"
                            />
                            {d.dir === 'je' && (
                              <label
                                title="Enregistrer aussi en épargne affectée à cette dette"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--fg)] cursor-pointer min-h-[36px]"
                              >
                                <input
                                  type="checkbox"
                                  checked={payUseSavings}
                                  onChange={(e) => setPayUseSavings(e.target.checked)}
                                  className="accent-[var(--acc)] h-3.5 w-3.5"
                                />
                                <span>Épargne</span>
                              </label>
                            )}
                            <button
                              type="submit"
                              title="Valider le paiement"
                              aria-label="Valider le paiement"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--acc)] text-[var(--acc-fg)] hover:bg-[var(--acc-hover)] shrink-0"
                            >
                              <Check className="w-4 h-4" strokeWidth={2.5} />
                            </button>
                            <button
                              type="button"
                              title="Annuler"
                              aria-label="Annuler"
                              onClick={() => {
                                setPayingId(null);
                                setPayValue('');
                              }}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] text-[var(--mute)] hover:text-[var(--fg)] shrink-0"
                            >
                              <X className="w-4 h-4" strokeWidth={1.85} />
                            </button>
                          </form>
                        ) : (
                          <button
                            type="button"
                            title={d.dir === 'on' ? 'Enregistrer un remboursement reçu (ajouté dans Gagné)' : 'Enregistrer un remboursement'}
                            aria-label={`Payer ${d.name}`}
                            onClick={() => {
                              setPayingId(d.id);
                              setPayValue('');
                              setPayUseSavings(true);
                            }}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ok)] hover:bg-[var(--surface-subtle)] shrink-0"
                          >
                            <Banknote className="w-4 h-4" strokeWidth={2} />
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onFlipDebt(d.id)}
                      aria-label={`Inverser le sens pour ${d.name}`}
                      title="Inverser le sens"
                      className="inline-flex items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)] w-9 min-h-[36px]"
                    >
                      <ArrowLeftRight className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <ConfirmDeleteButton
                      ariaLabel={`Supprimer ${d.name}`}
                      onConfirm={() => onDeleteDebt(d.id)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--fg)]">Ajouter</h2>
        <form
          onSubmit={handleSubmit}
          className="mt-4 grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="d-dir" className="text-xs font-medium text-[var(--mute)]">
              Sens
            </label>
            <select
              id="d-dir"
              aria-label="Sens"
              value={dir}
              onChange={(e) => setDir(e.target.value as DebtDirection)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            >
              <option value="je">Je dois</option>
              <option value="on">On me doit</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="d-name" className="text-xs font-medium text-[var(--mute)]">
              Nom
            </label>
            <input
              id="d-name"
              type="text"
              required
              placeholder="Personne ou organisme"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="d-amt" className="text-xs font-medium text-[var(--mute)]">
              Montant (FC)
            </label>
            <input
              id="d-amt"
              type="number"
              min="1"
              step="any"
              required
              placeholder="Ex. 25000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="d-due" className="text-xs font-medium text-[var(--mute)]">
              Échéance
            </label>
            <input
              id="d-due"
              type="date"
              required
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="d-why" className="text-xs font-medium text-[var(--mute)]">
              Motif (optionnel)
            </label>
            <input
              id="d-why"
              type="text"
              placeholder="Ex. Transport, avance"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-xl bg-[var(--acc)] px-4 py-2.5 text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] min-h-[42px] whitespace-nowrap"
            >
              Ajouter
            </button>
          </div>
        </form>
        <p className="mt-3 text-xs text-[var(--mute)]">
          Si quelqu&apos;un qui te devait te paie, le montant est automatiquement ajouté dans
          « Revenus → Gagné ». Lorsque tu rembourses une dette (« Je dois »), elle peut être
          imputée à ton épargne.
        </p>
      </section>
    </div>
  );
}
