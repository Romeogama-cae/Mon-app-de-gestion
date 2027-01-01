import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  Plus,
  Upload,
} from 'lucide-react';
import {
  DAILY_EXPENSE_TARGET,
  getExpenseLevel,
  getExpenseStatusMeta,
} from '../lib/expenseStatus';
import {
  flattenTransactions,
  formatDisplayDate,
  formatFC,
  formatMonthLabel,
  formatShortMonth,
  getToday,
  sumAmount,
} from '../lib/storage';
import { AuthProfile } from '../lib/auth';
import { AppState, MONTH_INITIALS, TransactionType, ViewKey } from '../types';
import { DailyExpensesCard } from './DailyExpensesCard';
import { PaletteKey } from './ThemeControls';
import { TransactionIcon } from './TransactionIcon';

interface DashboardViewProps {
  state: AppState;
  profile: AuthProfile;
  palette: PaletteKey;
  period: string;
  onPeriodChange: (period: string) => void;
  onNavigate: (view: ViewKey) => void;
  onAddTx: (entry: {
    d: string;
    t: TransactionType;
    c: string;
    a: number;
    n: string;
  }) => void;
  onDeleteTx: (id: string) => void;
}

function getPeriodDays(effectivePeriod: string, today: string): number {
  const currentMonth = today.slice(0, 7);
  const currentYear = today.slice(0, 4);

  if (effectivePeriod.length === 7) {
    const [y, m] = effectivePeriod.split('-').map(Number);
    if (effectivePeriod === currentMonth) {
      return Math.max(1, Number(today.slice(8, 10)));
    }
    return Math.max(1, new Date(y, m, 0).getDate());
  }

  const y = Number(effectivePeriod);
  if (effectivePeriod === currentYear) {
    const start = new Date(y, 0, 1).getTime();
    const now = new Date(today + 'T00:00:00').getTime();
    return Math.max(1, Math.floor((now - start) / 86_400_000) + 1);
  }
  const isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return isLeap ? 366 : 365;
}

const CAT_COLORS = [
  'var(--navy-strong)',
  'var(--navy-mid)',
  '#d97706',
  '#2563eb',
  '#7c3aed',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function DashboardView({
  state,
  profile,
  palette,
  period,
  onPeriodChange,
  onNavigate,
  onAddTx,
  onDeleteTx,
}: DashboardViewProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [chartMode, setChartMode] = useState<'flux' | 'solde'>('flux');
  const today = getToday();
  const [showDailyExpenses, setShowDailyExpenses] = useState(false);
  const [dailyDate, setDailyDate] = useState(today);

  const data = useMemo(() => {
    const all = flattenTransactions(state);
    const months = Object.keys(state.tx)
      .filter((m) => (state.tx[m]?.length ?? 0) > 0)
      .sort()
      .reverse();
    const years = Array.from(
      new Set([today.slice(0, 4), ...months.map((m) => m.slice(0, 4))])
    )
      .sort()
      .reverse();

    const effectivePeriod =
      period && (period.length === 4 || months.includes(period))
        ? period
        : months[0] || today.slice(0, 4);

    const periodItems = all.filter((x) => x.d.startsWith(effectivePeriod));
    const rev = sumAmount(periodItems, (x) => x.t === 'rev');
    const dep = sumAmount(periodItems, (x) => x.t === 'dep');
    const epa = sumAmount(periodItems, (x) => x.t === 'epa');
    const emp = sumAmount(periodItems, (x) => x.t === 'emp');
    const solde = rev + emp - dep - epa;

    const year = effectivePeriod.slice(0, 4);
    const monthlySeries = MONTH_INITIALS.map((label, idx) => {
      const ym = `${year}-${String(idx + 1).padStart(2, '0')}`;
      const list = state.tx[ym] || [];
      const mRev = sumAmount(list, (x) => x.t === 'rev');
      const mDep = sumAmount(list, (x) => x.t === 'dep');
      const mEpa = sumAmount(list, (x) => x.t === 'epa');
      const mEmp = sumAmount(list, (x) => x.t === 'emp');
      return {
        label,
        ym,
        rev: mRev,
        dep: mDep,
        epa: mEpa,
        solde: mRev + mEmp - mDep - mEpa,
        hasData: list.length > 0,
      };
    });

    const maxFlux = Math.max(1, ...monthlySeries.flatMap((m) => [m.rev, m.dep]));
    const maxAbsSolde = Math.max(1, ...monthlySeries.map((m) => Math.abs(m.solde)));

    const dateSet = new Set(all.map((x) => x.d));
    const sortedDates = Array.from(dateSet).sort();
    const lastDate = sortedDates[sortedDates.length - 1];

    let streak = 0;
    const cursor = new Date();
    while (true) {
      const localIso = new Date(cursor.getTime() - cursor.getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 10);
      if (!dateSet.has(localIso)) break;
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const alerts: { text: string; actionView: ViewKey; actionLabel: string }[] = [];
    for (const d of state.meta.debts) {
      const rem = d.a - d.paid;
      if (rem > 0 && d.due < today) {
        alerts.push({
          text: `${d.dir === 'je' ? 'Tu dois' : 'On te doit'} ${formatFC(rem)} (${d.name}).`,
          actionView: 'dettes',
          actionLabel: 'Gérer les dettes',
        });
      }
    }

    if (effectivePeriod.length === 7) {
      for (const [cat, limit] of Object.entries(state.meta.budgets)) {
        const spent = sumAmount(periodItems, (x) => x.t === 'dep' && x.c === cat);
        if (spent > limit) {
          alerts.push({
            text: `Budget ${cat} dépassé de ${formatFC(spent - limit)}.`,
            actionView: 'objectifs',
            actionLabel: 'Voir les budgets',
          });
        }
      }
    }

    if (lastDate) {
      const diffDays = Math.floor(
        (new Date(today + 'T00:00:00').getTime() -
          new Date(lastDate + 'T00:00:00').getTime()) /
          86_400_000
      );
      if (diffDays > 2) {
        alerts.push({
          text: `Aucune opération saisie depuis ${diffDays} jours.`,
          actionView: 'saisir',
          actionLabel: 'Saisir maintenant',
        });
      }
    }

    const catTotals: Record<string, number> = {};
    for (const x of periodItems) {
      if (x.t === 'dep') {
        catTotals[x.c] = (catTotals[x.c] || 0) + x.a;
      }
    }
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

    const recentTx = all
      .slice()
      .sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id))
      .slice(0, 5);

    // Gauge calculation: prioritize goals if any exist, else savings rate vs 20% target
    const totalGoalTarget = state.meta.goals.reduce((s, g) => s + (g.target || 0), 0);
    const totalGoalDone = state.meta.goals.reduce((s, g) => {
      const cur =
        g.kind === 'epargne'
          ? sumAmount(
              all,
              (x) =>
                x.t === 'epa' &&
                x.d >= g.start &&
                x.d <= g.end &&
                (!x.target || (x.target.kind === 'goal' && x.target.id === g.id))
            )
          : g.cur || 0;
      return s + Math.min(g.target, cur);
    }, 0);

    const savingsPct = rev > 0 ? Math.min(100, Math.round((epa / rev) * 100)) : 0;
    const goalPct =
      totalGoalTarget > 0 ? Math.min(100, Math.round((totalGoalDone / totalGoalTarget) * 100)) : 0;
    const gaugeUsingGoals = state.meta.goals.length > 0 && totalGoalTarget > 0;
    const gaugePct = gaugeUsingGoals ? goalPct : savingsPct;
    const gaugeLabel = gaugeUsingGoals ? 'Objectifs atteints' : "Taux d'épargne";

    // Daily average expense vs 7 500 FC threshold
    const periodDays = getPeriodDays(effectivePeriod, today);
    const avgDailyDep = Math.round(dep / periodDays);
    const todayDep = sumAmount(all, (x) => x.t === 'dep' && x.d === today);
    const expenseLevel = getExpenseLevel(avgDailyDep);

    // Today's plan stats for reminder fallback
    const todayActivities = state.days[today.slice(0, 7)]?.[today] || [];
    const todayDone = todayActivities.filter((a) => a.done || a.onTime).length;

    return {
      allCount: all.length,
      months,
      years,
      effectivePeriod,
      rev,
      dep,
      epa,
      emp,
      solde,
      periodDays,
      avgDailyDep,
      todayDep,
      expenseLevel,
      year,
      monthlySeries,
      maxFlux,
      maxAbsSolde,
      streak,
      alerts,
      sortedCats,
      recentTx,
      gaugeUsingGoals,
      gaugePct,
      gaugeLabel,
      savingsPct,
      todayActivities,
      todayDone,
    };
  }, [state, period, today]);

  const activeMonth = hoveredMonth !== null ? data.monthlySeries[hoveredMonth] : null;

  // Semi-circular arc geometry (180deg -> 360deg)
  const gaugeCx = 110;
  const gaugeCy = 108;
  const gaugeR = 82;
  const totalSweep = 180;
  const mainPct = Math.max(0, Math.min(100, data.gaugePct));
  const primaryAngle = 180 + (mainPct / 100) * totalSweep;
  // Secondary dark highlight slice inside achieved progress to echo the 2-tone arc aesthetic
  const accentStartPct = Math.min(mainPct, mainPct * 0.68);
  const accentSplitAngle = 180 + (accentStartPct / 100) * totalSweep;

  const depShareOfRev = data.rev > 0 ? Math.round((data.dep / data.rev) * 100) : null;
  const primaryAlert = data.alerts[0] || null;

  const statusMeta = getExpenseStatusMeta(data.avgDailyDep);
  const barFillPct = statusMeta.barFillPct;
  const thresholdMarkerPct = statusMeta.thresholdMarkerPct;
  const StatusIcon = statusMeta.Icon;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--fg)]">
            Tableau de bord
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--mute)]">
            {data.allCount === 0
              ? 'Planifie, suis et organise tes ressources simplement.'
              : data.effectivePeriod.length === 4
                ? `Synthèse annuelle ${data.effectivePeriod}`
                : formatMonthLabel(data.effectivePeriod)}
            {data.emp > 0 ? ` · Emprunts : ${formatFC(data.emp)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {data.allCount > 0 && (
            <select
              id="period-select"
              aria-label="Période"
              value={data.effectivePeriod}
              onChange={(e) => onPeriodChange(e.target.value)}
              className="hidden sm:inline-flex rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--fg)] min-h-[40px] cursor-pointer"
            >
              {data.years.map((y) => (
                <option key={y} value={y}>
                  Année {y}
                </option>
              ))}
              {data.months.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => onNavigate('saisir')}
            title="Nouvelle opération"
            aria-label="Nouvelle opération"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--acc)] text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] shrink-0"
          >
            <Plus className="w-4.5 h-4.5" strokeWidth={2.25} />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('donnees')}
            title="Importer des données"
            aria-label="Importer des données"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] transition-colors hover:bg-[var(--surface-subtle)] shrink-0"
          >
            <Upload className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Mobile period selector row */}
      {data.allCount > 0 && (
        <div className="sm:hidden -mt-2">
          <select
            aria-label="Période"
            value={data.effectivePeriod}
            onChange={(e) => onPeriodChange(e.target.value)}
            className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--fg)] min-h-[40px] cursor-pointer"
          >
            {data.years.map((y) => (
              <option key={y} value={y}>
                Année {y}
              </option>
            ))}
            {data.months.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Row 1: 4-Column KPI Strip (2x2 on mobile) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {/* Hero Featured Card */}
        <div className="rounded-2xl sm:rounded-3xl hero-gradient-card p-3.5 sm:p-5 flex flex-col justify-between min-h-[124px] sm:min-h-[144px] min-w-0 transition-transform hover:-translate-y-0.5">
          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
            <span className="text-xs sm:text-sm font-medium leading-tight text-white/90">
              Solde de la période
            </span>
            <button
              type="button"
              onClick={() => onNavigate('saisir')}
              aria-label="Saisir une opération"
              className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-white text-[#101714] transition-transform hover:scale-105 shrink-0"
            >
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
            </button>
          </div>
          <div className="mt-2.5 sm:mt-3 font-mono text-base sm:text-2xl xl:text-[26px] font-bold leading-tight tracking-tight tabular-nums text-white break-words">
            {formatFC(data.solde)}
          </div>
          <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs leading-snug text-white/80">
            {data.allCount === 0
              ? 'Commence par une première opération'
              : data.solde < 0
                ? 'Déficit sur la période'
                : 'Situation positive'}
          </div>
        </div>

        {/* Revenus */}
        <div className="rounded-2xl sm:rounded-3xl banner-rev p-3.5 sm:p-5 flex flex-col justify-between min-h-[124px] sm:min-h-[144px] min-w-0 hover:-translate-y-0.5 transition-transform">
          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
            <span className="text-xs sm:text-sm font-semibold leading-tight opacity-90">
              Revenus
            </span>
            <button
              type="button"
              onClick={() => onNavigate('saisir')}
              aria-label="Voir les revenus"
              className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-white/80 dark:bg-white/10 text-current transition-colors hover:bg-white dark:hover:bg-white/20 shrink-0"
            >
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
            </button>
          </div>
          <div className="mt-2.5 sm:mt-3 font-mono text-base sm:text-2xl xl:text-[26px] font-bold leading-tight tracking-tight tabular-nums break-words">
            {formatFC(data.rev)}
          </div>
          <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs leading-snug opacity-80">
            {data.rev > 0 ? 'Entrées hors emprunts' : 'Aucun revenu enregistré'}
          </div>
        </div>

        {/* Dépenses */}
        <div className={`rounded-2xl sm:rounded-3xl ${statusMeta.bannerClass} p-3.5 sm:p-5 flex flex-col justify-between min-h-[124px] sm:min-h-[144px] min-w-0 hover:-translate-y-0.5 transition-transform`}>
          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
            <span className="text-xs sm:text-sm font-semibold leading-tight opacity-95">
              Dépenses
            </span>
            <button
              type="button"
              onClick={() => onNavigate('saisir')}
              aria-label="Voir les dépenses"
              className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-white/75 dark:bg-white/10 text-current transition-colors hover:bg-white dark:hover:bg-white/20 shrink-0"
            >
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
            </button>
          </div>
          <div className="mt-2.5 sm:mt-3 font-mono text-base sm:text-2xl xl:text-[26px] font-bold leading-tight tracking-tight tabular-nums break-words">
            {formatFC(data.dep)}
          </div>
          <div className="mt-1.5 sm:mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-medium leading-snug">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--status-accent)' }}
                aria-hidden="true"
              />
              {statusMeta.label}
            </span>
            <span className="font-mono tabular-nums opacity-85">
              {depShareOfRev !== null ? `${depShareOfRev} % rev.` : `${formatFC(data.avgDailyDep)}/j`}
            </span>
          </div>
        </div>

        {/* Épargné */}
        <div className="rounded-2xl sm:rounded-3xl banner-epa p-3.5 sm:p-5 flex flex-col justify-between min-h-[124px] sm:min-h-[144px] min-w-0 hover:-translate-y-0.5 transition-transform">
          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
            <span className="text-xs sm:text-sm font-semibold leading-tight opacity-90">
              Épargné
            </span>
            <button
              type="button"
              onClick={() => onNavigate('objectifs')}
              aria-label="Voir les objectifs"
              className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-white/80 dark:bg-white/10 text-current transition-colors hover:bg-white dark:hover:bg-white/20 shrink-0"
            >
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2} />
            </button>
          </div>
          <div className="mt-2.5 sm:mt-3 font-mono text-base sm:text-2xl xl:text-[26px] font-bold leading-tight tracking-tight tabular-nums break-words">
            {formatFC(data.epa)}
          </div>
          <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs leading-snug opacity-80">
            {data.rev > 0 ? `Taux : ${data.savingsPct} %` : 'Mois sans revenu'}
          </div>
        </div>
      </div>

      {/* Daily Expense Threshold Banner */}
      <section
        aria-label="Dépense moyenne journalière"
        className={`rounded-2xl sm:rounded-3xl ${statusMeta.bannerClass} p-4 sm:px-5 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4`}
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <span
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/75 dark:bg-white/10 shrink-0"
            style={{ color: 'var(--status-accent)' }}
            aria-hidden="true"
          >
            <StatusIcon className="w-5 h-5" strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="text-sm font-bold">
                Dépense moyenne journalière
              </span>
              <span className="text-xs font-bold uppercase tracking-wide opacity-90">
                · État : {statusMeta.label}
              </span>
            </div>
            <p className="mt-0.5 text-xs opacity-85 leading-relaxed">
              {statusMeta.desc} · Aujourd&apos;hui :{' '}
              <span className="font-mono font-semibold tabular-nums">
                {formatFC(data.todayDep)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 md:min-w-[300px] shrink-0">
          <div className="flex-1 min-w-[160px] space-y-1.5">
            <div
              className="relative h-2.5 w-full rounded-full overflow-visible"
              style={{ backgroundColor: 'var(--status-track)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${barFillPct}%`,
                  backgroundColor: 'var(--status-bar)',
                }}
              />
              <span
                className="absolute top-[-3px] bottom-[-3px] w-0.5 rounded-full bg-current opacity-65"
                style={{ left: `${thresholdMarkerPct}%` }}
                title={`Seuil : ${formatFC(DAILY_EXPENSE_TARGET)} / jour`}
                aria-hidden="true"
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-medium opacity-80">
              <span className="tabular-nums">0 FC</span>
              <span className="font-mono tabular-nums">
                Seuil : {formatFC(DAILY_EXPENSE_TARGET)} / j
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <div className="sm:text-right shrink-0">
              <div className="font-mono text-xl font-bold tabular-nums leading-none">
                {formatFC(data.avgDailyDep)}
              </div>
              <div className="mt-1 text-[11px] font-medium opacity-80">
                par jour ({data.periodDays} j)
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDailyDate(today);
                setShowDailyExpenses((v) => !v);
              }}
              aria-expanded={showDailyExpenses}
              title="Enregistrer les dépenses du jour"
              aria-label="Enregistrer les dépenses du jour"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/85 dark:bg-white/15 text-current transition-transform hover:scale-105 shrink-0"
            >
              <Plus
                className={`w-4.5 h-4.5 transition-transform ${showDailyExpenses ? 'rotate-45' : ''}`}
                strokeWidth={2.4}
              />
            </button>
          </div>
        </div>
      </section>

      {showDailyExpenses && (
        <DailyExpensesCard
          state={state}
          profile={profile}
          palette={palette}
          date={dailyDate}
          onSelectDate={setDailyDate}
          onAddTx={onAddTx}
          onDeleteTx={onDeleteTx}
          onClose={() => setShowDailyExpenses(false)}
          showRecentDays
        />
      )}

      {/* Row 2: 3-Column Bento Grid (Analyse full width + Rappels & Catégories 2-by-2 on mobile) */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
        {/* Capsule Bar Chart */}
        <section className="col-span-2 lg:col-span-6 rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-5 flex flex-col justify-between min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">
                Analyse {data.year}
              </h2>
              <p className="text-xs font-mono tabular-nums text-[var(--mute)] mt-0.5 min-h-[16px]">
                {activeMonth
                  ? `${formatShortMonth(activeMonth.ym)} : +${formatFC(activeMonth.rev)} · −${formatFC(activeMonth.dep)}`
                  : chartMode === 'flux'
                    ? 'Revenus et dépenses mensuels'
                    : 'Solde mensuel net'}
              </p>
            </div>

            <div className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] p-0.5">
              <button
                type="button"
                onClick={() => setChartMode('flux')}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMode === 'flux'
                    ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
                    : 'text-[var(--mute)] hover:text-[var(--fg)]'
                }`}
              >
                Flux
              </button>
              <button
                type="button"
                onClick={() => setChartMode('solde')}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMode === 'solde'
                    ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
                    : 'text-[var(--mute)] hover:text-[var(--fg)]'
                }`}
              >
                Solde
              </button>
            </div>
          </div>

          <div
            className="mt-5 flex items-end gap-1.5 sm:gap-2 h-40"
            onMouseLeave={() => setHoveredMonth(null)}
          >
            {data.monthlySeries.map((m, i) => {
              const isSelected = data.effectivePeriod === m.ym;
              const isClickable = data.months.includes(m.ym);

              if (chartMode === 'solde') {
                const absPct = m.hasData
                  ? Math.max(22, (Math.abs(m.solde) / data.maxAbsSolde) * 100)
                  : 42 + ((i * 17) % 28);
                return (
                  <button
                    key={m.ym}
                    type="button"
                    onClick={() => isClickable && onPeriodChange(m.ym)}
                    onMouseEnter={() => setHoveredMonth(i)}
                    onFocus={() => setHoveredMonth(i)}
                    aria-label={`${formatShortMonth(m.ym)} : solde ${formatFC(m.solde)}`}
                    className={`flex-1 flex flex-col items-center justify-end h-full gap-2 ${
                      isClickable ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[30px] rounded-full transition-all ${
                          !m.hasData
                            ? 'striped-bar opacity-70'
                            : m.solde < 0
                              ? 'bg-[var(--bad)]'
                              : isSelected
                                ? 'bg-[var(--navy-strong)]'
                                : 'bg-[var(--bar-rev)]'
                        }`}
                        style={{ height: `${absPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-medium ${
                        isSelected ? 'text-[var(--navy)] font-bold' : 'text-[var(--mute)]'
                      }`}
                    >
                      {m.label}
                    </span>
                  </button>
                );
              }

              // Flux mode: dual tall capsules for active months, single striped capsule for empty months
              const revH = m.rev > 0 ? Math.max(18, (m.rev / data.maxFlux) * 100) : 0;
              const depH = m.dep > 0 ? Math.max(18, (m.dep / data.maxFlux) * 100) : 0;
              const placeholderH = 44 + ((i * 23) % 34);

              return (
                <button
                  key={m.ym}
                  type="button"
                  onClick={() => isClickable && onPeriodChange(m.ym)}
                  onMouseEnter={() => setHoveredMonth(i)}
                  onFocus={() => setHoveredMonth(i)}
                  aria-label={`${formatShortMonth(m.ym)} : revenus ${formatFC(m.rev)}, dépenses ${formatFC(m.dep)}`}
                  className={`flex-1 flex flex-col items-center justify-end h-full gap-2 ${
                    isClickable ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <div className="w-full flex-1 flex items-end justify-center gap-0.5">
                    {!m.hasData ? (
                      <div
                        className="w-full max-w-[28px] rounded-full striped-bar opacity-70"
                        style={{ height: `${placeholderH}%` }}
                      />
                    ) : (
                      <>
                        <div
                          className="w-[46%] max-w-[14px] rounded-full transition-all"
                          style={{
                            height: `${revH || 10}%`,
                            backgroundColor: isSelected ? 'var(--navy-mid)' : 'var(--bar-rev)',
                            opacity: revH ? 1 : 0.2,
                          }}
                        />
                        <div
                          className="w-[46%] max-w-[14px] rounded-full transition-all"
                          style={{
                            height: `${depH || 10}%`,
                            backgroundColor: isSelected ? 'var(--navy-strong)' : 'var(--bar-dep)',
                            opacity: depH ? 1 : 0.2,
                          }}
                        />
                      </>
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      isSelected ? 'text-[var(--navy)] font-bold' : 'text-[var(--mute)]'
                    }`}
                  >
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Reminders Card */}
        <section
          className={`col-span-1 lg:col-span-3 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 flex flex-col justify-between min-w-0 ${
            primaryAlert ? 'banner-alert' : 'card-elevated'
          }`}
        >
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-[var(--fg)]">Rappels</h2>
            {primaryAlert ? (
              <div className="mt-3 sm:mt-4">
                <div className="text-sm sm:text-base font-semibold leading-snug text-[var(--fg)]">
                  À régler
                </div>
                <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-[var(--mute)] leading-relaxed break-words">
                  {primaryAlert.text}
                </p>
                {data.alerts.length > 1 && (
                  <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-[var(--bad)] font-medium">
                    + {data.alerts.length - 1} autre{data.alerts.length > 2 ? 's' : ''} alerte
                    {data.alerts.length > 2 ? 's' : ''}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-3 sm:mt-4">
                <div className="text-sm sm:text-base font-semibold leading-snug text-[var(--fg)]">
                  {data.todayActivities.length > 0
                    ? `Journée : ${data.todayDone}/${data.todayActivities.length}`
                    : 'Tout est à jour'}
                </div>
                <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-[var(--mute)] leading-relaxed">
                  {data.streak > 0
                    ? `Série de ${data.streak} jour${data.streak > 1 ? 's' : ''}.`
                    : 'Pense à saisir tes mouvements.'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate(primaryAlert ? primaryAlert.actionView : 'journee')}
            className="mt-4 sm:mt-5 w-full inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-[var(--navy)] px-2.5 sm:px-4 py-2 sm:py-2.5 text-[11px] sm:text-sm font-semibold leading-tight text-center text-[var(--navy-fg)] transition-opacity hover:opacity-90"
          >
            <CalendarClock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={2} />
            <span>{primaryAlert ? primaryAlert.actionLabel : 'Ma journée'}</span>
          </button>
        </section>

        {/* Top Categories Card */}
        <section className="col-span-1 lg:col-span-3 rounded-2xl sm:rounded-3xl card-elevated p-3.5 sm:p-5 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-1.5 sm:gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-[var(--fg)] truncate">
                Catégories
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('saisir')}
                title="Voir les catégories"
                aria-label="Voir les catégories"
                className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
              >
                <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.85} />
              </button>
            </div>

            {data.sortedCats.length === 0 ? (
              <p className="mt-3 sm:mt-4 text-xs sm:text-sm text-[var(--mute)]">
                Aucune dépense sur cette période.
              </p>
            ) : (
              <div className="mt-3 sm:mt-4 space-y-2.5 sm:space-y-3">
                {data.sortedCats.slice(0, 5).map(([cat, amount], idx) => (
                  <div
                    key={cat}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: CAT_COLORS[idx % CAT_COLORS.length] }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-[var(--fg)] truncate">
                          {cat}
                        </div>
                        <div className="hidden sm:block text-[11px] font-mono tabular-nums text-[var(--mute)]">
                          {data.dep > 0 ? Math.round((amount / data.dep) * 100) : 0} % des dépenses
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1 pl-4 sm:pl-0 shrink-0">
                      <span className="sm:hidden text-[10px] font-mono tabular-nums text-[var(--mute)]">
                        {data.dep > 0 ? Math.round((amount / data.dep) * 100) : 0} %
                      </span>
                      <span className="font-mono text-[11px] sm:text-xs font-semibold tabular-nums text-[var(--fg)] whitespace-nowrap">
                        {formatFC(amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Row 3: 2-Column Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4">
        {/* Recent Operations */}
        <section className="md:col-span-7 rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--fg)]">Dernières opérations</h2>
            <button
              type="button"
              onClick={() => onNavigate('saisir')}
              title="Ajouter une opération"
              aria-label="Ajouter une opération"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>

          {data.recentTx.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--mute)]">
              Tes dernières opérations s&apos;afficheront ici.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.recentTx.map((tx) => {
                const isPos = tx.t === 'rev' || tx.t === 'emp';
                return (
                  <div key={tx.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <TransactionIcon type={tx.t} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--fg)] truncate">
                          {tx.c}
                        </div>
                        <div className="text-xs text-[var(--mute)] truncate">
                          {formatDisplayDate(tx.d)}
                          {tx.n ? ` · ${tx.n}` : ''}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        isPos ? 'text-[var(--ok)]' : 'text-[var(--fg)]'
                      }`}
                    >
                      {isPos ? '+' : '−'}
                      {formatFC(tx.a)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Semi-Circle Progress Gauge */}
        <section className="md:col-span-5 rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-5 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--fg)]">
              {data.gaugeUsingGoals ? 'Progression' : 'Épargne'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('objectifs')}
              title="Voir les objectifs"
              aria-label="Voir les objectifs"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--navy)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
            >
              <ArrowUpRight className="w-4 h-4" strokeWidth={1.85} />
            </button>
          </div>

          <div className="mt-2 flex flex-col items-center justify-center">
            <svg
              viewBox="0 0 220 126"
              className="w-full max-w-[230px] h-auto"
              role="img"
              aria-label={`${data.gaugeLabel} : ${mainPct} pour cent`}
            >
              <defs>
                <pattern
                  id="gauge-stripes"
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="var(--stripe-color)"
                    strokeWidth="3.5"
                  />
                </pattern>
              </defs>

              {/* Remaining striped arc */}
              <path
                d={describeArc(gaugeCx, gaugeCy, gaugeR, 180, 360)}
                fill="none"
                stroke="url(#gauge-stripes)"
                strokeWidth="22"
                strokeLinecap="round"
              />

              {/* Reached primary arc */}
              {mainPct > 0 && (
                <path
                  d={describeArc(gaugeCx, gaugeCy, gaugeR, 180, Math.max(182, primaryAngle))}
                  fill="none"
                  stroke="var(--navy-mid)"
                  strokeWidth="22"
                  strokeLinecap="round"
                />
              )}

              {/* Dark leading segment for depth */}
              {mainPct > 12 && (
                <path
                  d={describeArc(
                    gaugeCx,
                    gaugeCy,
                    gaugeR,
                    accentSplitAngle,
                    Math.max(accentSplitAngle + 2, primaryAngle)
                  )}
                  fill="none"
                  stroke="var(--navy-strong)"
                  strokeWidth="22"
                  strokeLinecap="round"
                />
              )}

              <text
                x={gaugeCx}
                y={gaugeCy - 14}
                textAnchor="middle"
                fill="var(--fg)"
                className="font-mono font-bold tabular-nums"
                fontSize="30"
              >
                {mainPct}%
              </text>
              <text
                x={gaugeCx}
                y={gaugeCy + 8}
                textAnchor="middle"
                fill="var(--mute)"
                fontSize="11"
                fontWeight="500"
              >
                {data.gaugeLabel}
              </text>
            </svg>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[var(--mute)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--navy-mid)]" aria-hidden="true" />
                Atteint
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--navy-strong)]" aria-hidden="true" />
                En cours
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full striped-bar" aria-hidden="true" />
                Restant
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
