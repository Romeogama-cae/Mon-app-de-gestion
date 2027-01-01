export type TransactionType = 'dep' | 'rev' | 'epa' | 'emp';
export type GoalKind = 'manuel' | 'epargne';
export type DebtDirection = 'je' | 'on';
export type ActivityDomain = 'CAEX' | 'Formation' | 'Spirituel' | 'Corps';
export type ViewKey = 'bord' | 'saisir' | 'objectifs' | 'dettes' | 'journee' | 'donnees';

export interface TransactionTarget {
  kind: 'debt' | 'goal' | 'free';
  id?: string;
}

export interface Transaction {
  id: string;
  d: string; // YYYY-MM-DD
  t: TransactionType;
  c: string; // category
  a: number; // amount in FC
  n?: string; // optional note
  target?: TransactionTarget;
}

export interface Goal {
  id: string;
  name: string;
  kind: GoalKind;
  target: number;
  end: string; // YYYY-MM-DD
  start: string; // YYYY-MM-DD
  cur?: number;
}

export interface Debt {
  id: string;
  dir: DebtDirection;
  name: string;
  a: number;
  paid: number;
  due: string; // YYYY-MM-DD
  why: string;
}

export interface Activity {
  id: string;
  time: string; // HH:MM
  name: string;
  cat: ActivityDomain;
  done: boolean;
  onTime: boolean;
}

export interface MetaData {
  goals: Goal[];
  debts: Debt[];
  budgets: Record<string, number>;
}

export interface AppState {
  tx: Record<string, Transaction[]>; // keyed by YYYY-MM
  days: Record<string, Record<string, Activity[]>>; // keyed by YYYY-MM -> YYYY-MM-DD
  meta: MetaData;
}

export type BackupDocs = {
  meta: MetaData;
  [key: string]: MetaData | { items: Transaction[] } | { days: Record<string, Activity[]> };
};

export const CATEGORIES: Record<TransactionType, string[]> = {
  dep: [
    'Alimentation',
    'Transport',
    'Forfaits',
    'Achats',
    'Études',
    'Investissement CAEX',
    'Offert',
    'Offrandes',
    'Plan relationnel',
    'Empruntée (colonne Excel)',
    'Autre',
  ],
  rev: ['Gagné', 'Revenus CAEX', 'Reçu en cadeau', 'Autre'],
  epa: ['Épargne'],
  emp: ['Emprunt'],
};

export const TX_TYPE_LABELS: Record<TransactionType, string> = {
  dep: 'Dépense',
  rev: 'Revenu',
  epa: 'Mise en épargne',
  emp: 'Argent emprunté',
};

export const ACTIVITY_DOMAINS: ActivityDomain[] = ['CAEX', 'Formation', 'Spirituel', 'Corps'];

export const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export const NAV_ITEMS: { key: ViewKey; label: string }[] = [
  { key: 'bord', label: 'Tableau de bord' },
  { key: 'saisir', label: 'Saisir' },
  { key: 'objectifs', label: 'Objectifs' },
  { key: 'dettes', label: 'Dettes' },
  { key: 'journee', label: 'Journée' },
  { key: 'donnees', label: 'Données' },
];
