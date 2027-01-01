import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, PiggyBank, Target, X } from 'lucide-react';
import { formatFC } from '../lib/storage';
import { Debt, Goal, TransactionTarget } from '../types';

interface SavingsAllocationModalProps {
  open: boolean;
  amount: number;
  debts: Debt[]; // unpaid debts where dir === 'je'
  goals: Goal[];
  onConfirm: (target: TransactionTarget, autoNote?: string) => void;
  onCancel: () => void;
}

type Choice = 'debt' | 'goal' | 'free';

export function SavingsAllocationModal({
  open,
  amount,
  debts,
  goals,
  onConfirm,
  onCancel,
}: SavingsAllocationModalProps) {
  const defaultChoice: Choice =
    debts.length > 0 ? 'debt' : goals.length > 0 ? 'goal' : 'free';

  const [choice, setChoice] = useState<Choice>(defaultChoice);
  const [debtId, setDebtId] = useState<string>(debts[0]?.id || '');
  const [goalId, setGoalId] = useState<string>(goals[0]?.id || '');

  useEffect(() => {
    if (!open) return;
    setChoice(debts.length > 0 ? 'debt' : goals.length > 0 ? 'goal' : 'free');
    setDebtId(debts[0]?.id || '');
    setGoalId(goals[0]?.id || '');
  }, [open, debts, goals]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const canConfirm =
    choice === 'free' ||
    (choice === 'debt' && Boolean(debtId)) ||
    (choice === 'goal' && Boolean(goalId));

  const handleConfirm = () => {
    if (!canConfirm) return;
    if (choice === 'debt') {
      const debt = debts.find((d) => d.id === debtId);
      onConfirm(
        { kind: 'debt', id: debtId },
        debt ? `Remboursement dette : ${debt.name}` : 'Remboursement dette'
      );
      return;
    }
    if (choice === 'goal') {
      const goal = goals.find((g) => g.id === goalId);
      onConfirm(
        { kind: 'goal', id: goalId },
        goal ? `Objectif : ${goal.name}` : 'Affectation objectif'
      );
      return;
    }
    onConfirm({ kind: 'free' }, 'Épargne libre');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="epa-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onCancel}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md rounded-3xl card-elevated p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl shrink-0"
              style={{ backgroundColor: 'var(--navy-soft)', color: 'var(--navy)' }}
              aria-hidden="true"
            >
              <PiggyBank className="w-5 h-5" strokeWidth={2} />
            </span>
            <div>
              <h2 id="epa-modal-title" className="text-base font-bold text-[var(--fg)]">
                Où affecter cette épargne ?
              </h2>
              <p className="mt-0.5 text-xs font-mono font-semibold text-[var(--navy)]">
                {formatFC(amount)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Fermer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--mute)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)] shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <p className="text-xs text-[var(--mute)] leading-relaxed">
          Choisis si cette mise en épargne sert à rembourser une dette, à alimenter un objectif, ou à rester en réserve libre.
        </p>

        <div className="space-y-2.5" role="radiogroup" aria-label="Destination de l'épargne">
          {/* Option 1: Debt repayment */}
          <label
            className={`block rounded-2xl border p-3.5 transition-colors ${
              debts.length === 0
                ? 'border-[var(--line)] opacity-55 cursor-not-allowed bg-[var(--surface)]'
                : choice === 'debt'
                  ? 'border-[var(--navy)] bg-[var(--navy-soft)] cursor-pointer'
                  : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] cursor-pointer'
            }`}
          >
            <div className="flex items-center gap-3">
              <input
                type="radio"
                name="epa-choice"
                value="debt"
                disabled={debts.length === 0}
                checked={choice === 'debt'}
                onChange={() => setChoice('debt')}
                className="accent-[var(--acc)] h-4 w-4 shrink-0"
              />
              <ArrowUpRight className="w-4 h-4 text-[var(--bad)] shrink-0" strokeWidth={2} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[var(--fg)]">Rembourser une dette</div>
                <div className="text-[11px] text-[var(--mute)]">
                  {debts.length === 0
                    ? 'Aucune dette en cours (« Je dois »)'
                    : `${debts.length} dette${debts.length > 1 ? 's' : ''} en cours`}
                </div>
              </div>
            </div>
            {choice === 'debt' && debts.length > 0 && (
              <select
                aria-label="Choisir la dette à rembourser"
                value={debtId}
                onChange={(e) => setDebtId(e.target.value)}
                className="mt-3 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[40px]"
              >
                {debts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — reste {formatFC(d.a - d.paid)}
                  </option>
                ))}
              </select>
            )}
          </label>

          {/* Option 2: Goal allocation */}
          <label
            className={`block rounded-2xl border p-3.5 transition-colors ${
              goals.length === 0
                ? 'border-[var(--line)] opacity-55 cursor-not-allowed bg-[var(--surface)]'
                : choice === 'goal'
                  ? 'border-[var(--navy)] bg-[var(--navy-soft)] cursor-pointer'
                  : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] cursor-pointer'
            }`}
          >
            <div className="flex items-center gap-3">
              <input
                type="radio"
                name="epa-choice"
                value="goal"
                disabled={goals.length === 0}
                checked={choice === 'goal'}
                onChange={() => setChoice('goal')}
                className="accent-[var(--acc)] h-4 w-4 shrink-0"
              />
              <Target className="w-4 h-4 text-[var(--navy)] shrink-0" strokeWidth={2} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[var(--fg)]">Mettre dans un objectif</div>
                <div className="text-[11px] text-[var(--mute)]">
                  {goals.length === 0
                    ? 'Aucun objectif créé'
                    : `${goals.length} objectif${goals.length > 1 ? 's' : ''} disponible${goals.length > 1 ? 's' : ''}`}
                </div>
              </div>
            </div>
            {choice === 'goal' && goals.length > 0 && (
              <select
                aria-label="Choisir l'objectif"
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="mt-3 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[40px]"
              >
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} — cible {formatFC(g.target)}
                  </option>
                ))}
              </select>
            )}
          </label>

          {/* Option 3: Free savings */}
          <label
            className={`block rounded-2xl border p-3.5 transition-colors cursor-pointer ${
              choice === 'free'
                ? 'border-[var(--navy)] bg-[var(--navy-soft)]'
                : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <div className="flex items-center gap-3">
              <input
                type="radio"
                name="epa-choice"
                value="free"
                checked={choice === 'free'}
                onChange={() => setChoice('free')}
                className="accent-[var(--acc)] h-4 w-4 shrink-0"
              />
              <PiggyBank className="w-4 h-4 text-[var(--ok)] shrink-0" strokeWidth={2} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[var(--fg)]">Garder en épargne libre</div>
                <div className="text-[11px] text-[var(--mute)]">
                  Non affectée à une dette ou un objectif précis
                </div>
              </div>
            </div>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--mute)] hover:text-[var(--fg)] min-h-[40px]"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--acc)] px-5 py-2 text-sm font-semibold text-[var(--acc-fg)] hover:bg-[var(--acc-hover)] disabled:opacity-45 disabled:cursor-not-allowed min-h-[40px]"
          >
            <Check className="w-4 h-4" strokeWidth={2.5} />
            Confirmer
          </button>
        </div>
      </div>
    </div>
  );
}
