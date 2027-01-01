import { Activity, AppState, BackupDocs, Debt, Goal, Transaction } from '../types';

export const STORAGE_KEY = 'ressources';

export function emptyState(): AppState {
  return {
    tx: {},
    days: {},
    meta: { goals: [], debts: [], budgets: {} },
  };
}

export function isoDate(date: Date = new Date()): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function getToday(): string {
  return isoDate(new Date());
}

export function createId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function formatFC(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FC`;
}

export function formatNumber(amount: number): string {
  return Math.round(amount).toLocaleString('fr-FR');
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const label = new Date(y, m - 1, 15).toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatShortMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const label = new Date(y, m - 1, 15).toLocaleDateString('fr-FR', {
    month: 'long',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatDisplayDate(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return iso;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function stateToDocs(state: AppState): BackupDocs {
  const out: BackupDocs = {
    meta: {
      goals: state.meta.goals,
      debts: state.meta.debts,
      budgets: state.meta.budgets,
    },
  };
  for (const m in state.tx) {
    out[`tx-${m}`] = { items: state.tx[m] };
  }
  for (const m in state.days) {
    out[`days-${m}`] = { days: state.days[m] };
  }
  return out;
}

export function docsToState(raw: unknown): AppState {
  const state = emptyState();
  if (!raw || typeof raw !== 'object') return state;
  const obj = raw as Record<string, unknown>;

  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (!val || typeof val !== 'object') continue;
    const cloned = JSON.parse(JSON.stringify(val));

    if (key === 'meta') {
      state.meta = {
        goals: Array.isArray(cloned.goals) ? (cloned.goals as Goal[]) : [],
        debts: Array.isArray(cloned.debts) ? (cloned.debts as Debt[]) : [],
        budgets:
          cloned.budgets && typeof cloned.budgets === 'object' && !Array.isArray(cloned.budgets)
            ? (cloned.budgets as Record<string, number>)
            : {},
      };
    } else if (/^tx-\d{4}-\d{2}$/.test(key)) {
      const items = Array.isArray(cloned.items) ? (cloned.items as Transaction[]) : [];
      state.tx[key.slice(3)] = items;
    } else if (/^days-\d{4}-\d{2}$/.test(key)) {
      const days =
        cloned.days && typeof cloned.days === 'object' && !Array.isArray(cloned.days)
          ? (cloned.days as Record<string, Activity[]>)
          : {};
      state.days[key.slice(5)] = days;
    }
  }
  return state;
}

export function loadLocalState(): { state: AppState; error?: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: emptyState() };
    return { state: docsToState(JSON.parse(raw)) };
  } catch {
    return {
      state: emptyState(),
      error: "Impossible de lire les données locales sur cet appareil.",
    };
  }
}

export function saveLocalState(state: AppState): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToDocs(state)));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Impossible d'enregistrer ici : télécharge une sauvegarde.",
    };
  }
}

function mergeById<T extends { id: string }>(base: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of base) {
    if (item && typeof item.id === 'string') map.set(item.id, item);
  }
  for (const item of incoming) {
    if (item && typeof item.id === 'string') map.set(item.id, item);
  }
  return Array.from(map.values());
}

export function mergeBackupIntoState(
  current: AppState,
  rawJson: string
): { nextState: AppState; importedKeys: number; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        nextState: current,
        importedKeys: 0,
        error: "Ce fichier n'est pas une sauvegarde de cette application.",
      };
    }

    const keys = Object.keys(parsed).filter((k) =>
      /^(meta|tx-\d{4}-\d{2}|days-\d{4}-\d{2})$/.test(k)
    );
    if (!keys.length) {
      return {
        nextState: current,
        importedKeys: 0,
        error: "Ce fichier n'est pas une sauvegarde de cette application.",
      };
    }

    const curDocs = stateToDocs(current);
    for (const k of keys) {
      const n = parsed[k] as Record<string, unknown>;
      if (!n || typeof n !== 'object') continue;
      if (k === 'meta') {
        const curMeta = curDocs.meta;
        const incomingGoals = Array.isArray(n.goals) ? (n.goals as Goal[]) : [];
        const incomingDebts = Array.isArray(n.debts) ? (n.debts as Debt[]) : [];
        const incomingBudgets =
          n.budgets && typeof n.budgets === 'object' && !Array.isArray(n.budgets)
            ? (n.budgets as Record<string, number>)
            : {};
        curDocs.meta = {
          goals: mergeById(curMeta.goals, incomingGoals),
          debts: mergeById(curMeta.debts, incomingDebts),
          budgets: { ...incomingBudgets, ...curMeta.budgets },
        };
      } else if (k.startsWith('tx-')) {
        const existing = curDocs[k] as { items: Transaction[] } | undefined;
        const incomingItems = Array.isArray(n.items) ? (n.items as Transaction[]) : [];
        curDocs[k] = {
          items: mergeById(existing?.items || [], incomingItems),
        };
      } else if (k.startsWith('days-')) {
        const existing = curDocs[k] as { days: Record<string, Activity[]> } | undefined;
        const incomingDays =
          n.days && typeof n.days === 'object' && !Array.isArray(n.days)
            ? (n.days as Record<string, Activity[]>)
            : {};
        curDocs[k] = {
          days: { ...incomingDays, ...(existing?.days || {}) },
        };
      }
    }

    return { nextState: docsToState(curDocs), importedKeys: keys.length };
  } catch {
    return {
      nextState: current,
      importedKeys: 0,
      error: "Ce fichier n'est pas une sauvegarde de cette application.",
    };
  }
}

export function downloadBackup(state: AppState): void {
  const data = JSON.stringify(stateToDocs(state), null, 2);
  const blob = new Blob([data], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sauvegarde-${getToday()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function flattenTransactions(state: AppState): Transaction[] {
  return Object.values(state.tx).flat();
}

export function sumAmount(items: Transaction[], predicate: (t: Transaction) => boolean): number {
  let total = 0;
  for (const item of items) {
    if (predicate(item)) total += Number(item.a) || 0;
  }
  return total;
}
