import { ArrowDownRight, ArrowUpRight, HandCoins, PiggyBank } from 'lucide-react';
import { TransactionType, TX_TYPE_LABELS } from '../types';

export const TX_ICON_MAP: Record<
  TransactionType,
  {
    Icon: typeof ArrowDownRight;
    bg: string;
    color: string;
    label: string;
  }
> = {
  dep: {
    Icon: ArrowDownRight,
    bg: 'var(--bad-soft)',
    color: 'var(--bad)',
    label: TX_TYPE_LABELS.dep,
  },
  rev: {
    Icon: ArrowUpRight,
    bg: 'var(--ok-soft)',
    color: 'var(--ok)',
    label: TX_TYPE_LABELS.rev,
  },
  epa: {
    Icon: PiggyBank,
    bg: 'var(--navy-soft)',
    color: 'var(--navy)',
    label: TX_TYPE_LABELS.epa,
  },
  emp: {
    Icon: HandCoins,
    bg: 'var(--surface-subtle)',
    color: 'var(--fg)',
    label: TX_TYPE_LABELS.emp,
  },
};

interface TransactionIconProps {
  type: TransactionType;
  size?: 'sm' | 'md';
}

export function TransactionIcon({ type, size = 'md' }: TransactionIconProps) {
  const meta = TX_ICON_MAP[type];
  const Icon = meta.Icon;
  const boxClass = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <span
      title={meta.label}
      aria-label={meta.label}
      role="img"
      className={`inline-flex ${boxClass} shrink-0 items-center justify-center rounded-full`}
      style={{
        backgroundColor: meta.bg,
        color: meta.color,
      }}
    >
      <Icon className={iconClass} strokeWidth={2.1} />
    </span>
  );
}
