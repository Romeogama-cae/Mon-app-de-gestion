import { AlertTriangle, CheckCircle2, Gauge } from 'lucide-react';
import { formatFC } from './storage';

export const DAILY_EXPENSE_TARGET = 7500;
export const DAILY_EXPENSE_LOW_BOUND = Math.round(DAILY_EXPENSE_TARGET * 0.8); // 6 000 FC

export type ExpenseLevel = 'good' | 'normal' | 'high';

export function getExpenseLevel(amount: number): ExpenseLevel {
  if (amount > DAILY_EXPENSE_TARGET) return 'high';
  if (amount >= DAILY_EXPENSE_LOW_BOUND) return 'normal';
  return 'good';
}

export function getExpenseStatusMeta(amount: number) {
  const level = getExpenseLevel(amount);
  const scaleMax = DAILY_EXPENSE_TARGET * 1.25;
  const barFillPct = Math.min(100, Math.round((Math.max(0, amount) / scaleMax) * 100));
  const thresholdMarkerPct = Math.round((DAILY_EXPENSE_TARGET / scaleMax) * 100);

  if (level === 'good') {
    return {
      level,
      label: 'Bien',
      desc: `En dessous de la moyenne (${formatFC(DAILY_EXPENSE_LOW_BOUND)} / j)`,
      bannerClass: 'banner-status-good',
      dotColor: '#16a34a',
      Icon: CheckCircle2,
      barFillPct,
      thresholdMarkerPct,
    };
  }

  if (level === 'normal') {
    return {
      level,
      label: 'Normal',
      desc: `Dans la norme autour de ${formatFC(DAILY_EXPENSE_TARGET)} / j`,
      bannerClass: 'banner-status-normal',
      dotColor: '#ca8a04',
      Icon: Gauge,
      barFillPct,
      thresholdMarkerPct,
    };
  }

  return {
    level,
    label: 'Élevé',
    desc: `Au-dessus du seuil de ${formatFC(DAILY_EXPENSE_TARGET)} / j (+${formatFC(
      Math.round(amount - DAILY_EXPENSE_TARGET)
    )})`,
    bannerClass: 'banner-status-high',
    dotColor: '#dc2626',
    Icon: AlertTriangle,
    barFillPct,
    thresholdMarkerPct,
  };
}
