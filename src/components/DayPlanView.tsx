import { FormEvent, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  FileDown,
  Pencil,
  X,
} from 'lucide-react';
import { AuthProfile } from '../lib/auth';
import { downloadDaySummaryPdf } from '../lib/pdf';
import { getToday, isoDate } from '../lib/storage';
import { ACTIVITY_DOMAINS, Activity, ActivityDomain, AppState, TransactionType } from '../types';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';
import { DailyExpensesCard } from './DailyExpensesCard';
import { PaletteKey } from './ThemeControls';

interface DayPlanViewProps {
  state: AppState;
  profile: AuthProfile;
  palette: PaletteKey;
  onAddActivity: (
    date: string,
    activity: { time: string; name: string; cat: ActivityDomain }
  ) => void;
  onEditActivity: (
    date: string,
    id: string,
    updates: { time: string; name: string; cat: ActivityDomain }
  ) => void;
  onToggleActivity: (date: string, id: string, field: 'done' | 'onTime', checked: boolean) => void;
  onDeleteActivity: (date: string, id: string) => void;
  onCopyPreviousDay: (date: string) => boolean;
  onAddTx: (entry: {
    d: string;
    t: TransactionType;
    c: string;
    a: number;
    n: string;
  }) => void;
  onDeleteTx: (id: string) => void;
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() + deltaDays);
  return isoDate(dt);
}

export function DayPlanView({
  state,
  profile,
  palette,
  onAddActivity,
  onEditActivity,
  onToggleActivity,
  onDeleteActivity,
  onCopyPreviousDay,
  onAddTx,
  onDeleteTx,
}: DayPlanViewProps) {
  const [selectedDay, setSelectedDay] = useState(getToday());
  const [time, setTime] = useState('');
  const [name, setName] = useState('');
  const [cat, setCat] = useState<ActivityDomain>('CAEX');
  const [domainFilter, setDomainFilter] = useState<'all' | ActivityDomain>('all');

  // Inline editing & expanded duplicate group state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTime, setEditTime] = useState('');
  const [editName, setEditName] = useState('');
  const [editCat, setEditCat] = useState<ActivityDomain>('CAEX');
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});

  const { activities, filtered, groupedTasks, domainCounts, hasPreviousPlan } = useMemo(() => {
    const monthKey = selectedDay.slice(0, 7);
    const list = state.days[monthKey]?.[selectedDay] || [];

    const allDays: Record<string, typeof list> = {};
    for (const m in state.days) {
      Object.assign(allDays, state.days[m]);
    }
    const prevKey = Object.keys(allDays)
      .filter((k) => k < selectedDay && (allDays[k]?.length ?? 0) > 0)
      .sort()
      .pop();

    const filteredList =
      domainFilter === 'all' ? list : list.filter((a) => a.cat === domainFilter);

    const counts: Record<string, number> = {};
    for (const a of list) {
      counts[a.cat] = (counts[a.cat] || 0) + 1;
    }

    const groupMap = new Map<
      string,
      {
        key: string;
        name: string;
        items: Activity[];
        domains: ActivityDomain[];
        doneCount: number;
        onTimeCount: number;
        times: string[];
      }
    >();
    for (const a of filteredList) {
      const key = a.name.trim().toLowerCase();
      const existing = groupMap.get(key);
      if (existing) {
        existing.items.push(a);
        if (!existing.domains.includes(a.cat)) existing.domains.push(a.cat);
        if (a.done) existing.doneCount += 1;
        if (a.onTime) existing.onTimeCount += 1;
        existing.times.push(a.time);
      } else {
        groupMap.set(key, {
          key,
          name: a.name.trim(),
          items: [a],
          domains: [a.cat],
          doneCount: a.done ? 1 : 0,
          onTimeCount: a.onTime ? 1 : 0,
          times: [a.time],
        });
      }
    }

    return {
      activities: list,
      filtered: filteredList,
      groupedTasks: Array.from(groupMap.values()),
      domainCounts: counts,
      hasPreviousPlan: Boolean(prevKey),
    };
  }, [state.days, selectedDay, domainFilter]);

  const doneCount = activities.filter((a) => a.done && !a.onTime).length;
  const onTimeCount = activities.filter((a) => a.onTime).length;
  const completedCount = doneCount + onTimeCount;
  const pctDone = activities.length > 0 ? Math.round((completedCount / activities.length) * 100) : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDay || !time || !name.trim()) return;
    onAddActivity(selectedDay, { time, name: name.trim(), cat });
    setTime('');
    setName('');
  };

  const startEdit = (activity: Activity) => {
    setEditingId(activity.id);
    setEditTime(activity.time);
    setEditName(activity.name);
    setEditCat(activity.cat);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTime('');
    setEditName('');
  };

  const saveEdit = (e: FormEvent, id: string) => {
    e.preventDefault();
    if (!editTime || !editName.trim()) return;
    onEditActivity(selectedDay, id, {
      time: editTime,
      name: editName.trim(),
      cat: editCat,
    });
    cancelEdit();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--fg)]">
            Journée
          </h1>
          <p className="mt-0.5 text-sm text-[var(--mute)]">
            Planifie, modifie tes créneaux et coche ce qui est fait à l&apos;heure.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void downloadDaySummaryPdf(state, selectedDay, { profile, palette })}
          title="Télécharger le résumé de la journée en PDF"
          aria-label="Télécharger le résumé de la journée en PDF"
          className="inline-flex items-center gap-2 rounded-full bg-[var(--acc)] px-4 py-2 text-sm font-semibold text-[var(--acc-fg)] hover:bg-[var(--acc-hover)] transition-colors min-h-[40px] whitespace-nowrap shrink-0"
        >
          <FileDown className="w-4 h-4" strokeWidth={2.2} />
          <span>PDF</span>
        </button>
      </div>

      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0 flex-1 sm:flex-none">
            <button
              type="button"
              onClick={() => {
                cancelEdit();
                setSelectedDay((d) => shiftIsoDate(d, -1));
              }}
              aria-label="Jour précédent"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-subtle)] min-h-[40px] w-9 sm:w-10 shrink-0"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={2} />
            </button>
            <input
              id="day-input"
              type="date"
              aria-label="Jour"
              value={selectedDay}
              onChange={(e) => {
                cancelEdit();
                setSelectedDay(e.target.value);
              }}
              className="min-w-0 flex-1 sm:flex-none rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2 sm:px-3 py-1.5 text-xs sm:text-sm font-mono text-[var(--fg)] min-h-[40px]"
            />
            <button
              type="button"
              onClick={() => {
                cancelEdit();
                setSelectedDay((d) => shiftIsoDate(d, 1));
              }}
              aria-label="Jour suivant"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-subtle)] min-h-[40px] w-9 sm:w-10 shrink-0"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={2} />
            </button>
            {selectedDay !== getToday() && (
              <button
                type="button"
                title="Aller à aujourd'hui"
                aria-label="Aller à aujourd'hui"
                onClick={() => {
                  cancelEdit();
                  setSelectedDay(getToday());
                }}
                className="inline-flex h-10 w-9 sm:w-10 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--navy)] hover:bg-[var(--navy-soft)] shrink-0"
              >
                <CalendarDays className="w-4 h-4" strokeWidth={2} />
              </button>
            )}
          </div>

          <button
            type="button"
            title="Reprendre le dernier planning"
            aria-label="Reprendre le dernier planning"
            onClick={() => onCopyPreviousDay(selectedDay)}
            disabled={activities.length > 0 || !hasPreviousPlan}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] transition-colors hover:bg-[var(--surface-subtle)] disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <Copy className="w-4 h-4" strokeWidth={1.85} />
          </button>
        </div>

        {/* Progress & Domain filter */}
        {activities.length > 0 && (
          <div className="mt-5 space-y-3">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-mono tabular-nums text-[var(--mute)]">
                <span>
                  {completedCount}/{activities.length} cochées · {doneCount} faite{doneCount > 1 ? 's' : ''} · {onTimeCount} à
                  l&apos;heure
                </span>
                <span className="font-semibold text-[var(--navy)]">{pctDone} %</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                <div
                  className={`h-full rounded-full ${
                    pctDone === 100 ? 'bg-[var(--ok)]' : 'bg-[var(--acc)]'
                  }`}
                  style={{ width: `${pctDone}%` }}
                />
              </div>
            </div>

            <div
              role="group"
              aria-label="Filtrer par domaine"
              className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[var(--surface-subtle)] p-1"
            >
              <button
                type="button"
                aria-pressed={domainFilter === 'all'}
                onClick={() => setDomainFilter('all')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  domainFilter === 'all'
                    ? 'bg-[var(--surface)] text-[var(--navy)] shadow-xs'
                    : 'text-[var(--mute)] hover:text-[var(--fg)]'
                }`}
              >
                Tous ({activities.length})
              </button>
              {ACTIVITY_DOMAINS.map((domain) => (
                <button
                  key={domain}
                  type="button"
                  aria-pressed={domainFilter === domain}
                  onClick={() => setDomainFilter(domain)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    domainFilter === domain
                      ? 'bg-[var(--surface)] text-[var(--navy)] shadow-xs'
                      : 'text-[var(--mute)] hover:text-[var(--fg)]'
                  }`}
                >
                  {domain}
                  {domainCounts[domain] ? ` (${domainCounts[domain]})` : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4">
          {activities.length === 0 ? (
            <p className="text-sm text-[var(--mute)]">Rien de prévu ce jour.</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-[var(--mute)]">Aucune activité dans ce domaine.</p>
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {groupedTasks.map((group) => {
                const isMulti = group.items.length > 1;
                const isExpanded = Boolean(expandedTasks[group.key]);

                if (!isMulti) {
                  const a = group.items[0];
                  const isEditing = editingId === a.id;

                  if (isEditing) {
                    return (
                      <form
                        key={a.id}
                        onSubmit={(e) => saveEdit(e, a.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') cancelEdit();
                        }}
                        className="py-3 first:pt-1 last:pb-0 flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 my-1"
                      >
                        <input
                          type="time"
                          required
                          aria-label="Modifier l'heure"
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                          className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-sm font-mono text-[var(--fg)] min-h-[38px]"
                        />
                        <input
                          type="text"
                          required
                          autoFocus
                          aria-label="Modifier le nom de l'activité"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 min-w-[160px] rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--fg)] min-h-[38px]"
                        />
                        <select
                          aria-label="Modifier le domaine"
                          value={editCat}
                          onChange={(e) => setEditCat(e.target.value as ActivityDomain)}
                          className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-sm text-[var(--fg)] min-h-[38px]"
                        >
                          {ACTIVITY_DOMAINS.map((domain) => (
                            <option key={domain} value={domain}>
                              {domain}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="submit"
                            title="Enregistrer"
                            aria-label="Enregistrer les modifications"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--acc)] text-[var(--acc-fg)] hover:bg-[var(--acc-hover)] shrink-0"
                          >
                            <Check className="w-4 h-4" strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            aria-label="Annuler la modification"
                            className="inline-flex items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--fg)] h-9 w-9"
                          >
                            <X className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0 rounded-xl px-2 -mx-2 hover:bg-[var(--surface-subtle)] transition-colors"
                    >
                      <div className="min-w-0 flex-1 basis-48">
                        <div
                          className={`text-sm break-words ${
                            a.done || a.onTime
                              ? 'line-through text-[var(--mute)]'
                              : 'text-[var(--fg)] font-semibold'
                          }`}
                        >
                          <span className="font-mono tabular-nums mr-2.5 text-[var(--navy)] font-semibold">
                            {a.time}
                          </span>
                          {a.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--mute)]">{a.cat}</div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div role="group" aria-label={`Statut de ${a.name} (un seul choix)`} className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-pressed={a.done && !a.onTime}
                            aria-label={a.done && !a.onTime ? `Décocher fait pour ${a.name}` : `Marquer ${a.name} fait`}
                            title={a.done && !a.onTime ? 'Fait (choix actif)' : 'Marquer comme fait'}
                            onClick={() => onToggleActivity(selectedDay, a.id, 'done', !(a.done && !a.onTime))}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                              a.done && !a.onTime
                                ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--ok)] hover:border-[var(--ok)]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                          </button>
                          <button
                            type="button"
                            aria-pressed={a.onTime}
                            aria-label={
                              a.onTime
                                ? `Décocher à l'heure pour ${a.name}`
                                : `Marquer ${a.name} à l'heure`
                            }
                            title={a.onTime ? "À l'heure (choix actif)" : "Marquer à l'heure"}
                            onClick={() => onToggleActivity(selectedDay, a.id, 'onTime', !a.onTime)}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                              a.onTime
                                ? 'border-[var(--navy)] bg-[var(--navy-soft)] text-[var(--navy)]'
                                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--navy)] hover:border-[var(--navy)]'
                            }`}
                          >
                            <Clock className="w-4 h-4" strokeWidth={2} />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => startEdit(a)}
                          aria-label={`Modifier l'activité ${a.name}`}
                          title="Modifier"
                          className="inline-flex items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--navy)] hover:border-[var(--navy)] w-9 min-h-[36px] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.85} />
                        </button>
                        <ConfirmDeleteButton
                          ariaLabel={`Supprimer l'activité ${a.name}`}
                          onConfirm={() => onDeleteActivity(selectedDay, a.id)}
                        />
                      </div>
                    </div>
                  );
                }

                // Grouped repeated task row (summed totals, no duplicate rows)
                const groupDoneOnly = group.items.filter((x) => x.done && !x.onTime).length;
                const allDone = groupDoneOnly + group.onTimeCount === group.items.length;
                return (
                  <div key={group.key} className="py-3 first:pt-1 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 -mx-2 hover:bg-[var(--surface-subtle)] transition-colors">
                      <div className="min-w-0 flex-1 basis-48">
                        <div
                          className={`flex flex-wrap items-baseline gap-2 text-sm break-words ${
                            allDone
                              ? 'line-through text-[var(--mute)]'
                              : 'text-[var(--fg)] font-semibold'
                          }`}
                        >
                          <span>{group.name}</span>
                          <span className="font-mono text-[11px] font-semibold text-[var(--navy)] no-underline">
                            ×{group.items.length}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--mute)] font-mono tabular-nums">
                          {group.times.join(', ')} · {group.domains.join(', ')} ·{' '}
                          {groupDoneOnly} faite{groupDoneOnly > 1 ? 's' : ''} ·{' '}
                          {group.onTimeCount} à l&apos;heure
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTasks((prev) => ({
                            ...prev,
                            [group.key]: !prev[group.key],
                          }))
                        }
                        aria-expanded={isExpanded}
                        title={isExpanded ? 'Masquer les créneaux' : 'Voir les créneaux'}
                        aria-label={
                          isExpanded
                            ? `Masquer les créneaux de ${group.name}`
                            : `Voir les créneaux de ${group.name}`
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)] shrink-0"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" strokeWidth={2} />
                        ) : (
                          <ChevronDown className="w-4 h-4" strokeWidth={2} />
                        )}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 space-y-2 rounded-xl bg-[var(--surface-subtle)] p-2.5">
                        {group.items.map((a) => {
                          const isEditing = editingId === a.id;
                          if (isEditing) {
                            return (
                              <form
                                key={a.id}
                                onSubmit={(e) => saveEdit(e, a.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') cancelEdit();
                                }}
                                className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--surface)] p-2"
                              >
                                <input
                                  type="time"
                                  required
                                  aria-label="Modifier l'heure"
                                  value={editTime}
                                  onChange={(e) => setEditTime(e.target.value)}
                                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs font-mono text-[var(--fg)] min-h-[34px]"
                                />
                                <input
                                  type="text"
                                  required
                                  autoFocus
                                  aria-label="Modifier le nom de l'activité"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="flex-1 min-w-[120px] rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--fg)] min-h-[34px]"
                                />
                                <select
                                  aria-label="Modifier le domaine"
                                  value={editCat}
                                  onChange={(e) => setEditCat(e.target.value as ActivityDomain)}
                                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--fg)] min-h-[34px]"
                                >
                                  {ACTIVITY_DOMAINS.map((domain) => (
                                    <option key={domain} value={domain}>
                                      {domain}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="submit"
                                  title="Enregistrer"
                                  aria-label="Enregistrer les modifications"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--acc)] text-[var(--acc-fg)]"
                                >
                                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                                </button>
                                <button
                                  type="button"
                                  onClick={cancelEdit}
                                  aria-label="Annuler la modification"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--mute)]"
                                >
                                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                              </form>
                            );
                          }

                          return (
                            <div
                              key={a.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className={a.done || a.onTime ? 'line-through text-[var(--mute)]' : 'text-[var(--fg)] font-medium'}>
                                <span className="font-mono font-semibold text-[var(--navy)] mr-2">
                                  {a.time}
                                </span>
                                {a.cat}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  aria-pressed={a.done && !a.onTime}
                                  title={a.done && !a.onTime ? 'Fait (choix actif)' : 'Marquer comme fait'}
                                  aria-label={a.done && !a.onTime ? `Décocher fait pour ${a.name}` : `Marquer ${a.name} fait`}
                                  onClick={() => onToggleActivity(selectedDay, a.id, 'done', !(a.done && !a.onTime))}
                                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                                    a.done && !a.onTime
                                      ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--mute)]'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
                                </button>
                                <button
                                  type="button"
                                  aria-pressed={a.onTime}
                                  title={a.onTime ? "À l'heure (choix actif)" : "Marquer à l'heure"}
                                  aria-label={a.onTime ? `Décocher à l'heure pour ${a.name}` : `Marquer ${a.name} à l'heure`}
                                  onClick={() => onToggleActivity(selectedDay, a.id, 'onTime', !a.onTime)}
                                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                                    a.onTime
                                      ? 'border-[var(--navy)] bg-[var(--navy-soft)] text-[var(--navy)]'
                                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--mute)]'
                                  }`}
                                >
                                  <Clock className="w-3.5 h-3.5" strokeWidth={2} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => startEdit(a)}
                                  title="Modifier"
                                  aria-label={`Modifier le créneau ${a.time} de ${a.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--mute)] hover:text-[var(--navy)]"
                                >
                                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.85} />
                                </button>
                                <ConfirmDeleteButton
                                  ariaLabel={`Supprimer le créneau ${a.time} de ${a.name}`}
                                  onConfirm={() => onDeleteActivity(selectedDay, a.id)}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--fg)]">Ajouter une activité</h2>
        <form
          onSubmit={handleSubmit}
          className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5"
        >
          <div className="flex flex-col gap-1.5 order-1">
            <label htmlFor="a-time" className="text-xs font-medium text-[var(--mute)]">
              Heure
            </label>
            <input
              id="a-time"
              type="time"
              required
              aria-label="Heure"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5 col-span-2 lg:col-span-1 order-3 lg:order-2">
            <label htmlFor="a-name" className="text-xs font-medium text-[var(--mute)]">
              Activité
            </label>
            <input
              id="a-name"
              type="text"
              required
              placeholder="Ex. Session d'étude"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            />
          </div>

          <div className="flex flex-col gap-1.5 order-2 lg:order-3">
            <label htmlFor="a-cat" className="text-xs font-medium text-[var(--mute)]">
              Domaine
            </label>
            <select
              id="a-cat"
              aria-label="Domaine"
              value={cat}
              onChange={(e) => setCat(e.target.value as ActivityDomain)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
            >
              {ACTIVITY_DOMAINS.map((domain) => (
                <option key={domain} value={domain}>
                  {domain}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end col-span-2 lg:col-span-1 order-4">
            <button
              type="submit"
              className="w-full rounded-full bg-[var(--acc)] px-4 py-2.5 text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] min-h-[42px] whitespace-nowrap"
            >
              Ajouter
            </button>
          </div>
        </form>
      </section>

      <DailyExpensesCard
        state={state}
        profile={profile}
        palette={palette}
        date={selectedDay}
        onSelectDate={(d) => {
          cancelEdit();
          setSelectedDay(d);
        }}
        onAddTx={onAddTx}
        onDeleteTx={onDeleteTx}
        showRecentDays
        hidePdfButton
      />
    </div>
  );
}
