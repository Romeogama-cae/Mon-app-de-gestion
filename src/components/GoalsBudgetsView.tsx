import { FormEvent, useMemo, useState } from 'react';
import { Check, Plus, TrendingUp, X } from 'lucide-react';
import {
  flattenTransactions,
  formatDisplayDate,
  formatFC,
  formatMonthLabel,
  formatNumber,
  getToday,
  sumAmount,
} from '../lib/storage';
import { AppState, CATEGORIES, GoalKind } from '../types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface GoalsBudgetsViewProps {
  state: AppState;
  onAddGoal: (goal: { name: string; kind: GoalKind; target: number; end: string }) => void;
  onAdvanceGoal: (id: string, delta: number) => void;
  onDeleteGoal: (id: string) => void;
  onSetBudget: (category: string, amount: number) => void;
}

export function GoalsBudgetsView({
  state,
  onAddGoal,
  onAdvanceGoal,
  onDeleteGoal,
  onSetBudget,
}: GoalsBudgetsViewProps) {
  const today = getToday();
  const currentMonth = today.slice(0, 7);

  const [goalName, setGoalName] = useState('');
  const [goalKind, setGoalKind] = useState<GoalKind>('manuel');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalEnd, setGoalEnd] = useState('');

  const [budgetCat, setBudgetCat] = useState(CATEGORIES.dep[0]);
  const [budgetAmt, setBudgetAmt] = useState('');

  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [advanceValue, setAdvanceValue] = useState('');

  const allTx = useMemo(() => flattenTransactions(state), [state]);

  const handleGoalSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(goalTarget);
    if (!goalName.trim() || !Number.isFinite(numeric) || numeric <= 0 || !goalEnd) return;
    onAddGoal({
      name: goalName.trim(),
      kind: goalKind,
      target: numeric,
      end: goalEnd,
    });
    setGoalName('');
    setGoalTarget('');
    setGoalEnd('');
  };

  const handleBudgetSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(budgetAmt);
    if (!Number.isFinite(numeric) || numeric < 0) return;
    onSetBudget(budgetCat, numeric);
    setBudgetAmt('');
  };

  const handleAdvanceSubmit = (id: string) => {
    const val = Number(advanceValue);
    if (!Number.isFinite(val) || val <= 0) return;
    onAdvanceGoal(id, val);
    setAdvanceValue('');
    setAdvancingId(null);
  };

  const budgetEntries = Object.entries(state.meta.budgets);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--navy)]">
          Objectifs
        </h1>
        <p className="mt-1 text-sm text-[var(--mute)]">
          Suis tes objectifs personnels et plafonne tes dépenses mensuelles.
        </p>
      </div>

      {/* Mes objectifs */}
      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--fg)]">Mes objectifs</h2>
          {state.meta.goals.length > 0 && (
            <span className="text-xs text-[var(--mute)] font-mono tabular-nums">
              {state.meta.goals.length} actif{state.meta.goals.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {state.meta.goals.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--mute)]">
            Aucun objectif. Commence par un seul.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[var(--line)]">
            {state.meta.goals.map((g) => {
              const current =
                g.kind === 'epargne'
                  ? sumAmount(
                      allTx,
                      (x) =>
                        x.t === 'epa' &&
                        x.d >= g.start &&
                        x.d <= g.end &&
                        (!x.target || (x.target.kind === 'goal' && x.target.id === g.id))
                    )
                  : g.cur || 0;
              const pct = g.target > 0 ? Math.min(100, (current / g.target) * 100) : 0;
              const remaining = Math.max(0, g.target - current);
              const weeksLeft = Math.max(
                1,
                Math.ceil(
                  (new Date(g.end + 'T00:00:00').getTime() -
                    new Date(today + 'T00:00:00').getTime()) /
                    604_800_000
                )
              );

              let statusText = '';
              if (remaining <= 0) statusText = ' · atteint';
              else if (g.end < today) statusText = ' · échéance dépassée';
              else if (g.kind === 'epargne') {
                statusText = ` · ${formatFC(remaining / weeksLeft)} par semaine`;
              }

              const isAdvancing = advancingId === g.id;

              return (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-1 last:pb-0"
                >
                  <div className="min-w-0 flex-1 basis-56">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-semibold text-[var(--fg)] break-words">
                        {g.name}
                      </span>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                          remaining <= 0 ? 'text-[var(--ok)]' : 'text-[var(--navy)]'
                        }`}
                      >
                        {Math.round(pct)} %
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                      <div
                        className={`h-full rounded-full ${
                          remaining <= 0 ? 'bg-[var(--ok)]' : 'bg-[var(--acc)]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 text-xs font-mono tabular-nums text-[var(--mute)]">
                      {formatNumber(current)} sur {formatNumber(g.target)} · avant le{' '}
                      {formatDisplayDate(g.end)}
                      <span
                        className={
                          remaining <= 0
                            ? 'text-[var(--ok)] font-sans font-semibold'
                            : g.end < today
                              ? 'text-[var(--bad)] font-sans font-semibold'
                              : 'font-sans'
                        }
                      >
                        {statusText}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {g.kind === 'manuel' && (
                      <>
                        {isAdvancing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleAdvanceSubmit(g.id);
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="number"
                              min="1"
                              step="any"
                              autoFocus
                              placeholder="+ combien"
                              value={advanceValue}
                              onChange={(e) => setAdvanceValue(e.target.value)}
                              className="w-28 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--fg)] min-h-[36px]"
                            />
                            <button
                              type="submit"
                              title="Valider"
                              aria-label="Valider la progression"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--acc)] text-[var(--acc-fg)] hover:bg-[var(--acc-hover)] shrink-0"
                            >
                              <Check className="w-4 h-4" strokeWidth={2.5} />
                            </button>
                            <button
                              type="button"
                              title="Annuler"
                              aria-label="Annuler"
                              onClick={() => {
                                setAdvancingId(null);
                                setAdvanceValue('');
                              }}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] text-[var(--mute)] hover:text-[var(--fg)] shrink-0"
                            >
                              <X className="w-4 h-4" strokeWidth={1.85} />
                            </button>
                          </form>
                        ) : (
                          <button
                            type="button"
                            title="Avancer l'objectif"
                            aria-label={`Avancer l'objectif ${g.name}`}
                            onClick={() => {
                              setAdvancingId(g.id);
                              setAdvanceValue('');
                            }}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--navy)] hover:bg-[var(--surface-subtle)] shrink-0"
                          >
                            <TrendingUp className="w-4 h-4" strokeWidth={2} />
                          </button>
                        )}
                      </>
                    )}
                    <ConfirmDeleteButton
                      ariaLabel={`Supprimer l'objectif ${g.name}`}
                      onConfirm={() => onDeleteGoal(g.id)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Ajouter un objectif */}
      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--fg)]">Ajouter un objectif</h2>
        <form
          onSubmit={handleGoalSubmit}
          className="mt-4 grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-3.5"
        >
          <div className="flex flex-col gap-1.5 col-span-2">
            <label htmlFor="g-name" className="text-xs font-medium text-[var(--mute)]">
              Objectif
            </label>
            <input
              id="g-name"
              type="text"
              required
              placeholder="Ex. Fonds d'urgence"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="g-kind" className="text-xs font-medium text-[var(--mute)]">
              Suivi
            </label>
            <select
              id="g-kind"
              aria-label="Suivi"
              value={goalKind}
              onChange={(e) => setGoalKind(e.target.value as GoalKind)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            >
              <option value="manuel">Suivi manuel</option>
              <option value="epargne">Somme à épargner</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="g-target" className="text-xs font-medium text-[var(--mute)]">
              Cible
            </label>
            <input
              id="g-target"
              type="number"
              min="1"
              step="any"
              required
              placeholder="Ex. 100000"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="g-end" className="text-xs font-medium text-[var(--mute)]">
              Échéance
            </label>
            <input
              id="g-end"
              type="date"
              required
              value={goalEnd}
              onChange={(e) => setGoalEnd(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex items-end col-span-2 sm:col-span-1 lg:col-span-5 justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--acc)] px-5 py-2.5 text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] min-h-[42px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" strokeWidth={2.25} />
              Ajouter
            </button>
          </div>
        </form>
      </section>

      {/* Budgets mensuels */}
      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--fg)]">Budgets mensuels</h2>
          <span className="text-xs text-[var(--mute)]">
            Suivi sur {formatMonthLabel(currentMonth)}
          </span>
        </div>

        <form
          onSubmit={handleBudgetSubmit}
          className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="b-cat" className="text-xs font-medium text-[var(--mute)]">
              Catégorie
            </label>
            <select
              id="b-cat"
              aria-label="Catégorie"
              value={budgetCat}
              onChange={(e) => setBudgetCat(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            >
              {CATEGORIES.dep.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="b-amt" className="text-xs font-medium text-[var(--mute)]">
              Plafond (0 = retirer)
            </label>
            <input
              id="b-amt"
              type="number"
              min="0"
              step="any"
              required
              placeholder="Ex. 50000"
              value={budgetAmt}
              onChange={(e) => setBudgetAmt(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex items-end col-span-2 sm:col-span-1">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--acc)] px-4 py-2.5 text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] min-h-[42px] whitespace-nowrap"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              Fixer
            </button>
          </div>
        </form>

        {budgetEntries.length > 0 && (
          <div className="mt-5 border-t border-[var(--line)] pt-4 space-y-3.5">
            {budgetEntries.map(([cat, limit]) => {
              const spent = sumAmount(
                allTx,
                (x) => x.t === 'dep' && x.c === cat && x.d.startsWith(currentMonth)
              );
              const over = spent > limit;
              const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
              return (
                <div key={cat}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--fg)]">
                      {cat}
                      {over && (
                        <span className="ml-2 text-xs font-semibold text-[var(--bad)]">
                          · Dépassé
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[var(--fg)]">
                      {formatFC(spent)}{' '}
                      <span className="text-[var(--mute)]">sur {formatFC(limit)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    <div
                      className={`h-full rounded-full ${over ? 'bg-[var(--bad)]' : 'bg-[var(--navy)]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
