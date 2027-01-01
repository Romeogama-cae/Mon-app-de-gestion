import { FormEvent, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, updateProfile, User } from 'firebase/auth';
import {
  ArrowLeft,
  CalendarCheck,
  Database,
  HandCoins,
  LayoutDashboard,
  Menu,
  PlusCircle,
  Search,
  Target,
  X,
} from 'lucide-react';
import { AppBackground } from './components/AppBackground';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { DataView } from './components/DataView';
import { DayPlanView } from './components/DayPlanView';
import { DebtsView } from './components/DebtsView';
import { GoalsBudgetsView } from './components/GoalsBudgetsView';
import { ProfileMenu } from './components/ProfileMenu';
import { PaletteKey, VALID_PALETTE_KEYS } from './components/ThemeControls';
import { Toast, ToastMessage } from './components/Toast';
import { TransactionsView } from './components/TransactionsView';
import {
  AuthProfile,
  clearAuthProfile,
  defaultAuthProfile,
  loadAuthProfile,
  normalizeEmail,
  saveAuthProfile,
} from './lib/auth';
import {
  clearCloudUserData,
  ensureUserCloudProfile,
  fetchInitialCloudData,
  migrateLocalStateToCloud,
  saveCloudMeta,
  saveCloudMonth,
  subscribeUserCloudData,
  updateUserCloudProfile,
} from './lib/cloudSync';
import { auth } from './lib/firebase';
import {
  createId,
  downloadBackup,
  emptyState,
  flattenTransactions,
  getToday,
  loadLocalState,
  mergeBackupIntoState,
  saveLocalState,
} from './lib/storage';
import {
  ActivityDomain,
  AppState,
  DebtDirection,
  GoalKind,
  NAV_ITEMS,
  TransactionTarget,
  TransactionType,
  ViewKey,
} from './types';

const THEME_KEY = 'ressources-theme';
const PALETTE_KEY = 'ressources-palette';

const NAV_ICONS: Record<ViewKey, typeof LayoutDashboard> = {
  bord: LayoutDashboard,
  saisir: PlusCircle,
  objectifs: Target,
  dettes: HandCoins,
  journee: CalendarCheck,
  donnees: Database,
};

const MENU_KEYS: ViewKey[] = ['bord', 'saisir', 'objectifs', 'dettes', 'journee'];

function BrandMark() {
  return (
    <span
      className="inline-flex h-8 w-8 items-center justify-center rounded-full shrink-0"
      style={{
        background: 'linear-gradient(145deg, var(--hero-grad-from), var(--hero-grad-to))',
      }}
      aria-hidden="true"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M5 13.5C5 9.5 8.5 6 13.5 6H19V11.5C19 16.5 15.5 20 11.5 20C7.8 20 5 17.2 5 13.5Z"
          stroke="white"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M9 15L14.5 9.5"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function hasAnyAppData(data: AppState): boolean {
  if (flattenTransactions(data).length > 0) return true;
  if (data.meta.goals.length > 0) return true;
  if (data.meta.debts.length > 0) return true;
  if (Object.keys(data.meta.budgets).length > 0) return true;
  return Object.values(data.days).some((monthObj) =>
    Object.values(monthObj).some((list) => list.length > 0)
  );
}

function toCachedProfile(base: Partial<AuthProfile> & { displayName: string; email?: string }): AuthProfile {
  return {
    initialized: true,
    displayName: base.displayName.trim().slice(0, 60) || 'Mon espace',
    email: base.email ? normalizeEmail(base.email) : undefined,
    avatarDataUrl: base.avatarDataUrl,
    hasPassword: false,
    updatedAt: new Date().toISOString(),
  };
}

export default function App() {
  const [state, setState] = useState<AppState>(() => emptyState());
  const stateRef = useRef<AppState>(state);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [profile, setProfile] = useState<AuthProfile>(() => loadAuthProfile());
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudReady, setCloudReady] = useState<boolean>(false);
  const [verifyTick, setVerifyTick] = useState<number>(0);

  const cloudReadyRef = useRef<boolean>(false);
  const syncedUidRef = useRef<string | null>(null);
  const pendingDisplayNameRef = useRef<string | undefined>(undefined);
  const unsubCloudRef = useRef<(() => void) | null>(null);

  const [view, setView] = useState<ViewKey>('bord');
  const [period, setPeriod] = useState<string>(() => getToday().slice(0, 4));
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false
  );
  const isDarkRef = useRef<boolean>(isDark);

  const [palette, setPalette] = useState<PaletteKey>(() => {
    if (typeof document !== 'undefined') {
      const attr = document.documentElement.getAttribute('data-palette') as PaletteKey | null;
      if (attr && VALID_PALETTE_KEYS.includes(attr)) return attr;
    }
    return 'emerald';
  });
  const paletteRef = useRef<PaletteKey>(palette);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    paletteRef.current = palette;
  }, [palette]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
    try {
      localStorage.setItem(PALETTE_KEY, palette);
    } catch {
      // ignore storage errors
    }
  }, [palette]);

  const notify = (text: string, kind: 'ok' | 'bad' = 'ok') => {
    setToast({ id: Date.now(), text, kind });
  };

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        if (unsubCloudRef.current) {
          unsubCloudRef.current();
          unsubCloudRef.current = null;
        }
        cloudReadyRef.current = false;
        syncedUidRef.current = null;
        setCloudReady(false);
        setStorageError(null);
        const empty = emptyState();
        stateRef.current = empty;
        setState(empty);
        setView('bord');
      }
    });

    return () => {
      unsubAuth();
      if (unsubCloudRef.current) {
        unsubCloudRef.current();
        unsubCloudRef.current = null;
      }
    };
  }, []);

  // Load initial cloud data & subscribe to real-time sync once authenticated + verified
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    if (syncedUidRef.current === firebaseUser.uid) return;

    let cancelled = false;
    syncedUidRef.current = firebaseUser.uid;
    cloudReadyRef.current = false;
    setCloudReady(false);
    setStorageError(null);

    const bootstrap = async () => {
      try {
        const cachedAuth = loadAuthProfile();
        const cachedLocal = loadLocalState();
        const cachedEmail = cachedAuth.email ? normalizeEmail(cachedAuth.email) : '';
        const currentEmail = firebaseUser.email ? normalizeEmail(firebaseUser.email) : '';
        const sameLocalOwner = !cachedEmail || cachedEmail === currentEmail;

        const cloudProfile = await ensureUserCloudProfile(firebaseUser, {
          fallbackName:
            pendingDisplayNameRef.current ||
            (sameLocalOwner && cachedAuth.displayName !== 'Mon espace'
              ? cachedAuth.displayName
              : undefined),
          palette: paletteRef.current,
          isDark: isDarkRef.current,
          avatarDataUrl: sameLocalOwner ? cachedAuth.avatarDataUrl || null : null,
        });
        pendingDisplayNameRef.current = undefined;
        if (cancelled) return;

        const nextProfile = toCachedProfile({
          displayName: cloudProfile.displayName,
          email: cloudProfile.email,
          avatarDataUrl: cloudProfile.avatarDataUrl || undefined,
        });
        setProfile(nextProfile);
        saveAuthProfile(nextProfile);
        setPalette(cloudProfile.palette);
        setIsDark(cloudProfile.isDark);

        const initialCloud = await fetchInitialCloudData(firebaseUser.uid);
        if (cancelled) return;

        let resolvedState = initialCloud.state;
        const cloudIsEmpty = !initialCloud.hasMeta && initialCloud.monthKeys.length === 0;
        const localHasData = hasAnyAppData(cachedLocal.state);

        if (cloudIsEmpty && localHasData && sameLocalOwner) {
          await migrateLocalStateToCloud(firebaseUser.uid, cachedLocal.state);
          if (cancelled) return;
          resolvedState = cachedLocal.state;
          notify('Tes données locales ont été sauvegardées dans ton compte synchronisé.');
        }

        stateRef.current = resolvedState;
        setState(resolvedState);
        saveLocalState(resolvedState);

        const txMonths = Object.keys(resolvedState.tx)
          .filter((m) => resolvedState.tx[m].length > 0)
          .sort()
          .reverse();
        if (txMonths.length > 0) {
          setPeriod(txMonths[0]);
        } else {
          setPeriod(getToday().slice(0, 4));
        }

        cloudReadyRef.current = true;
        setCloudReady(true);

        if (unsubCloudRef.current) {
          unsubCloudRef.current();
        }
        unsubCloudRef.current = subscribeUserCloudData(firebaseUser.uid, {
          onProfile: (remoteProfile) => {
            const updated = toCachedProfile({
              displayName: remoteProfile.displayName,
              email: remoteProfile.email,
              avatarDataUrl: remoteProfile.avatarDataUrl || undefined,
            });
            setProfile(updated);
            saveAuthProfile(updated);
            setPalette(remoteProfile.palette);
            setIsDark(remoteProfile.isDark);
          },
          onMeta: (remoteMeta) => {
            setState((prev) => {
              const next: AppState = { ...prev, meta: remoteMeta };
              stateRef.current = next;
              saveLocalState(next);
              return next;
            });
          },
          onMonths: (remoteTx, remoteDays) => {
            setState((prev) => {
              const next: AppState = { ...prev, tx: remoteTx, days: remoteDays };
              stateRef.current = next;
              saveLocalState(next);
              return next;
            });
          },
          onError: (message) => {
            setStorageError(message);
          },
        });
      } catch (err) {
        console.error('Cloud bootstrap error:', err);
        if (!cancelled) {
          syncedUidRef.current = null;
          setStorageError(
            'Impossible de charger tes données synchronisées. Vérifie ta connexion puis recharge la page.'
          );
          setCloudReady(true);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, verifyTick]);

  const syncDiffToCloud = (prev: AppState, next: AppState) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified || !cloudReadyRef.current) return;

    if (prev.meta !== next.meta) {
      void saveCloudMeta(uid, next.meta).catch(() => {
        setStorageError("Échec de la synchronisation des objectifs et dettes.");
        notify('Synchronisation impossible pour le moment.', 'bad');
      });
    }

    const monthKeys = new Set<string>([
      ...Object.keys(prev.tx),
      ...Object.keys(next.tx),
      ...Object.keys(prev.days),
      ...Object.keys(next.days),
    ]);

    for (const mKey of monthKeys) {
      if (prev.tx[mKey] !== next.tx[mKey] || prev.days[mKey] !== next.days[mKey]) {
        void saveCloudMonth(uid, mKey, next.tx[mKey] || [], next.days[mKey] || {}).catch(() => {
          setStorageError("Échec de la synchronisation d'un mois de données.");
          notify('Synchronisation impossible pour le moment.', 'bad');
        });
      }
    }
  };

  const commit = (updater: (prev: AppState) => AppState) => {
    const prev = stateRef.current;
    const next = updater(prev);
    stateRef.current = next;
    setState(next);
    const saved = saveLocalState(next);
    setStorageError(saved.ok ? null : saved.error || "Échec d'enregistrement local.");
    syncDiffToCloud(prev, next);
  };

  // Theme handlers synced to cloud profile
  const handleToggleDark = () => {
    const nextDark = !isDarkRef.current;
    setIsDark(nextDark);
    const uid = auth.currentUser?.uid;
    if (uid && auth.currentUser?.emailVerified && cloudReadyRef.current) {
      void updateUserCloudProfile(uid, { isDark: nextDark }).catch(() => {
        // Keep local preference even if offline
      });
    }
  };

  const handleSelectPalette = (nextPalette: PaletteKey) => {
    setPalette(nextPalette);
    const uid = auth.currentUser?.uid;
    if (uid && auth.currentUser?.emailVerified && cloudReadyRef.current) {
      void updateUserCloudProfile(uid, { palette: nextPalette }).catch(() => {
        // Keep local preference even if offline
      });
    }
  };

  // Profile & Auth actions
  const handleUpdateProfile = (nextProfile: AuthProfile, message: string) => {
    const cleanProfile = toCachedProfile({
      displayName: nextProfile.displayName,
      email: firebaseUser?.email || nextProfile.email,
      avatarDataUrl: nextProfile.avatarDataUrl,
    });
    const ok = saveAuthProfile(cleanProfile);
    if (!ok) {
      notify("Impossible d'enregistrer le profil localement.", 'bad');
      return;
    }
    setProfile(cleanProfile);
    notify(message);

    const user = auth.currentUser;
    if (user && user.emailVerified && cloudReadyRef.current) {
      if (user.displayName !== cleanProfile.displayName) {
        void updateProfile(user, { displayName: cleanProfile.displayName }).catch(() => {
          // Ignore auth profile mirror failures
        });
      }
      void updateUserCloudProfile(user.uid, {
        displayName: cleanProfile.displayName,
        avatarDataUrl: cleanProfile.avatarDataUrl ?? null,
      }).catch(() => {
        notify('Profil mis à jour ici, mais la synchronisation en ligne a échoué.', 'bad');
      });
    }
  };

  const handleSignOut = async () => {
    try {
      if (unsubCloudRef.current) {
        unsubCloudRef.current();
        unsubCloudRef.current = null;
      }
      clearAuthProfile();
      saveLocalState(emptyState());
      setProfile(defaultAuthProfile());
      await signOut(auth);
      notify('Déconnexion réussie.');
    } catch {
      notify('Impossible de se déconnecter pour le moment.', 'bad');
    }
  };

  // Transactions
  const handleAddTx = (entry: {
    d: string;
    t: TransactionType;
    c: string;
    a: number;
    n: string;
    target?: TransactionTarget;
  }) => {
    const monthKey = entry.d.slice(0, 7);
    let toastText = 'Opération enregistrée.';
    if (entry.t === 'epa' && entry.target?.kind === 'debt' && entry.target.id) {
      const debt = stateRef.current.meta.debts.find((d) => d.id === entry.target?.id);
      if (debt) toastText = `Épargne affectée au remboursement de « ${debt.name} ».`;
    } else if (entry.t === 'epa' && entry.target?.kind === 'goal' && entry.target.id) {
      const goal = stateRef.current.meta.goals.find((g) => g.id === entry.target?.id);
      if (goal) toastText = `Épargne affectée à l'objectif « ${goal.name} ».`;
    }

    commit((prev) => {
      const nextDebts = prev.meta.debts.map((d) => {
        if (entry.t === 'epa' && entry.target?.kind === 'debt' && d.id === entry.target.id) {
          const remaining = Math.max(0, d.a - d.paid);
          const applied = Math.min(remaining, entry.a);
          return { ...d, paid: d.paid + applied };
        }
        return d;
      });

      const nextGoals = prev.meta.goals.map((g) => {
        if (entry.t === 'epa' && entry.target?.kind === 'goal' && g.id === entry.target.id) {
          if (g.kind === 'manuel') {
            return { ...g, cur: (g.cur || 0) + entry.a };
          }
        }
        return g;
      });

      return {
        ...prev,
        tx: {
          ...prev.tx,
          [monthKey]: [...(prev.tx[monthKey] || []), { id: createId(), ...entry }],
        },
        meta: {
          ...prev.meta,
          debts: nextDebts,
          goals: nextGoals,
        },
      };
    });

    setPeriod(monthKey);
    notify(toastText);
  };

  const handleDeleteTx = (id: string) => {
    commit((prev) => {
      let deletedTx: AppState['tx'][string][number] | undefined;
      const nextTx: AppState['tx'] = {};
      for (const m in prev.tx) {
        const filtered = prev.tx[m].filter((item) => {
          if (item.id === id) {
            deletedTx = item;
            return false;
          }
          return true;
        });
        if (filtered.length > 0) nextTx[m] = filtered;
      }

      let nextDebts = prev.meta.debts;
      let nextGoals = prev.meta.goals;
      if (deletedTx?.target?.kind === 'debt' && deletedTx.target.id) {
        const debtId = deletedTx.target.id;
        const amt = deletedTx.a;
        nextDebts = prev.meta.debts.map((d) =>
          d.id === debtId ? { ...d, paid: Math.max(0, d.paid - amt) } : d
        );
      } else if (deletedTx?.target?.kind === 'goal' && deletedTx.target.id) {
        const goalId = deletedTx.target.id;
        const amt = deletedTx.a;
        nextGoals = prev.meta.goals.map((g) =>
          g.id === goalId && g.kind === 'manuel'
            ? { ...g, cur: Math.max(0, (g.cur || 0) - amt) }
            : g
        );
      }

      return {
        ...prev,
        tx: nextTx,
        meta: {
          ...prev.meta,
          debts: nextDebts,
          goals: nextGoals,
        },
      };
    });
    notify('Opération supprimée.');
  };

  // Goals
  const handleAddGoal = (goal: {
    name: string;
    kind: GoalKind;
    target: number;
    end: string;
  }) => {
    commit((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        goals: [
          ...prev.meta.goals,
          { id: createId(), ...goal, start: getToday(), cur: 0 },
        ],
      },
    }));
    notify('Objectif ajouté.');
  };

  const handleAdvanceGoal = (id: string, delta: number) => {
    commit((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        goals: prev.meta.goals.map((g) =>
          g.id === id ? { ...g, cur: (g.cur || 0) + delta } : g
        ),
      },
    }));
    notify('Progression mise à jour.');
  };

  const handleDeleteGoal = (id: string) => {
    commit((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        goals: prev.meta.goals.filter((g) => g.id !== id),
      },
    }));
    notify('Objectif supprimé.');
  };

  // Budgets
  const handleSetBudget = (category: string, amount: number) => {
    commit((prev) => {
      const budgets = { ...prev.meta.budgets };
      if (amount > 0) budgets[category] = amount;
      else delete budgets[category];
      return {
        ...prev,
        meta: { ...prev.meta, budgets },
      };
    });
    notify(amount > 0 ? 'Budget enregistré.' : 'Budget retiré.');
  };

  // Debts
  const handleAddDebt = (debt: {
    dir: DebtDirection;
    name: string;
    a: number;
    due: string;
    why: string;
  }) => {
    commit((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        debts: [...prev.meta.debts, { id: createId(), ...debt, paid: 0 }],
      },
    }));
    notify('Dette enregistrée.');
  };

  const handlePayDebt = (id: string, amount: number, useSavings = false) => {
    const today = getToday();
    const monthKey = today.slice(0, 7);
    const existingDebt = stateRef.current.meta.debts.find((d) => d.id === id);
    if (!existingDebt) return;

    const existingRem = Math.max(0, existingDebt.a - existingDebt.paid);
    const existingApplied = Math.min(existingRem, amount);
    const existingTxAmount = existingApplied > 0 ? existingApplied : amount;

    let toastText = 'Paiement enregistré.';
    if (existingDebt.dir === 'on') {
      toastText = `Remboursement reçu : +${Math.round(existingTxAmount).toLocaleString('fr-FR')} FC ajouté dans « Gagné ».`;
    } else if (existingDebt.dir === 'je' && useSavings) {
      toastText = `Remboursement de « ${existingDebt.name} » déduit de l'épargne.`;
    }

    commit((prev) => {
      const targetDebt = prev.meta.debts.find((d) => d.id === id);
      if (!targetDebt) return prev;
      const remaining = Math.max(0, targetDebt.a - targetDebt.paid);
      const applied = Math.min(remaining, amount);
      const txAmount = applied > 0 ? applied : amount;

      const nextDebts = prev.meta.debts.map((d) =>
        d.id === id ? { ...d, paid: Math.min(d.a, d.paid + amount) } : d
      );

      let nextTx = prev.tx;
      if (targetDebt.dir === 'on') {
        nextTx = {
          ...prev.tx,
          [monthKey]: [
            ...(prev.tx[monthKey] || []),
            {
              id: createId(),
              d: today,
              t: 'rev',
              c: 'Gagné',
              a: txAmount,
              n: `Remboursement reçu de ${targetDebt.name}`,
              target: { kind: 'debt', id: targetDebt.id },
            },
          ],
        };
      } else if (targetDebt.dir === 'je' && useSavings) {
        nextTx = {
          ...prev.tx,
          [monthKey]: [
            ...(prev.tx[monthKey] || []),
            {
              id: createId(),
              d: today,
              t: 'epa',
              c: 'Épargne',
              a: txAmount,
              n: `Remboursement dette : ${targetDebt.name}`,
              target: { kind: 'debt', id: targetDebt.id },
            },
          ],
        };
      }

      return {
        ...prev,
        tx: nextTx,
        meta: {
          ...prev.meta,
          debts: nextDebts,
        },
      };
    });

    notify(toastText);
  };

  const handleFlipDebt = (id: string) => {
    commit((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        debts: prev.meta.debts.map((d) =>
          d.id === id ? { ...d, dir: d.dir === 'je' ? 'on' : 'je' } : d
        ),
      },
    }));
    notify('Sens inversé.');
  };

  const handleDeleteDebt = (id: string) => {
    commit((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        debts: prev.meta.debts.filter((d) => d.id !== id),
      },
    }));
    notify('Entrée supprimée.');
  };

  // Daily activities
  const handleAddActivity = (
    date: string,
    activity: { time: string; name: string; cat: ActivityDomain }
  ) => {
    const monthKey = date.slice(0, 7);
    commit((prev) => {
      const currentMonthDays = prev.days[monthKey] || {};
      const currentList = currentMonthDays[date] || [];
      const nextList = [
        ...currentList,
        { id: createId(), ...activity, done: false, onTime: false },
      ].sort((a, b) => a.time.localeCompare(b.time));
      return {
        ...prev,
        days: {
          ...prev.days,
          [monthKey]: { ...currentMonthDays, [date]: nextList },
        },
      };
    });
    notify('Activité ajoutée.');
  };

  const handleEditActivity = (
    date: string,
    id: string,
    updates: { time: string; name: string; cat: ActivityDomain }
  ) => {
    const monthKey = date.slice(0, 7);
    commit((prev) => {
      const currentMonthDays = prev.days[monthKey] || {};
      const currentList = currentMonthDays[date] || [];
      const nextList = currentList
        .map((a) => (a.id === id ? { ...a, ...updates } : a))
        .sort((a, b) => a.time.localeCompare(b.time));
      return {
        ...prev,
        days: {
          ...prev.days,
          [monthKey]: { ...currentMonthDays, [date]: nextList },
        },
      };
    });
    notify('Activité modifiée.');
  };

  const handleToggleActivity = (
    date: string,
    id: string,
    field: 'done' | 'onTime',
    checked: boolean
  ) => {
    const monthKey = date.slice(0, 7);
    commit((prev) => {
      const currentMonthDays = prev.days[monthKey] || {};
      const currentList = currentMonthDays[date] || [];
      return {
        ...prev,
        days: {
          ...prev.days,
          [monthKey]: {
            ...currentMonthDays,
            [date]: currentList.map((a) => {
              if (a.id !== id) return a;
              // Mutually exclusive: selecting one option automatically clears the other
              if (field === 'done') {
                return { ...a, done: checked, onTime: checked ? false : a.onTime };
              }
              return { ...a, onTime: checked, done: checked ? false : a.done };
            }),
          },
        },
      };
    });
  };

  const handleDeleteActivity = (date: string, id: string) => {
    const monthKey = date.slice(0, 7);
    commit((prev) => {
      const currentMonthDays = prev.days[monthKey] || {};
      const currentList = currentMonthDays[date] || [];
      return {
        ...prev,
        days: {
          ...prev.days,
          [monthKey]: {
            ...currentMonthDays,
            [date]: currentList.filter((a) => a.id !== id),
          },
        },
      };
    });
    notify('Activité supprimée.');
  };

  const handleCopyPreviousDay = (date: string): boolean => {
    const monthKey = date.slice(0, 7);
    const existing = stateRef.current.days[monthKey]?.[date] || [];
    if (existing.length > 0) return false;

    const allDays: Record<string, typeof existing> = {};
    for (const m in stateRef.current.days) {
      Object.assign(allDays, stateRef.current.days[m]);
    }
    const prevKey = Object.keys(allDays)
      .filter((k) => k < date && (allDays[k]?.length ?? 0) > 0)
      .sort()
      .pop();

    if (!prevKey) return false;

    const cloned = allDays[prevKey].map((a) => ({
      ...a,
      id: createId(),
      done: false,
      onTime: false,
    }));

    commit((prev) => ({
      ...prev,
      days: {
        ...prev.days,
        [monthKey]: { ...(prev.days[monthKey] || {}), [date]: cloned },
      },
    }));
    notify('Dernier planning repris.');
    return true;
  };

  // Backup import / export / reset
  const handleImportJson = (raw: string): { ok: boolean; message: string } => {
    const prev = stateRef.current;
    const result = mergeBackupIntoState(prev, raw);
    if (result.error) {
      notify(result.error, 'bad');
      return { ok: false, message: result.error };
    }
    stateRef.current = result.nextState;
    setState(result.nextState);
    const saved = saveLocalState(result.nextState);
    if (!saved.ok) {
      const msg = saved.error || "Échec d'enregistrement.";
      setStorageError(msg);
      notify(msg, 'bad');
      return { ok: false, message: msg };
    }
    setStorageError(null);
    syncDiffToCloud(prev, result.nextState);
    const months = Object.keys(result.nextState.tx)
      .filter((m) => result.nextState.tx[m].length > 0)
      .sort()
      .reverse();
    setPeriod(months[0] || getToday().slice(0, 4));
    setView('bord');
    notify('Import terminé et synchronisé.');
    return { ok: true, message: 'Import terminé et synchronisé.' };
  };

  const handleExportJson = () => {
    downloadBackup(stateRef.current);
    notify('Sauvegarde téléchargée.');
  };

  const handleResetAll = () => {
    const knownMonths = Array.from(
      new Set([
        ...Object.keys(stateRef.current.tx),
        ...Object.keys(stateRef.current.days),
      ])
    );
    const fresh = emptyState();
    stateRef.current = fresh;
    setState(fresh);
    const saved = saveLocalState(fresh);
    setStorageError(saved.ok ? null : saved.error || "Échec d'enregistrement.");
    setPeriod(getToday().slice(0, 4));

    const uid = auth.currentUser?.uid;
    if (uid && auth.currentUser?.emailVerified && cloudReadyRef.current) {
      void clearCloudUserData(uid, knownMonths).catch(() => {
        setStorageError("Échec de la suppression dans le cloud.");
      });
    }
    notify('Données du compte effacées.');
  };

  const handleGlobalSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setView('saisir');
  };

  const isPasswordProvider = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'password')
  );

  // 1) Initial auth boot loader
  if (!authReady) {
    return (
      <div className="relative min-h-screen auth-backdrop flex items-center justify-center p-6">
        <AppBackground variant="auth" />
        <div className="relative z-10 rounded-3xl border border-[var(--line)] bg-[var(--surface)]/92 backdrop-blur-md px-8 py-6 text-center shadow-xl">
          <div className="text-base font-semibold text-[var(--fg)]">Mes ressources</div>
          <p className="mt-1 text-xs text-[var(--mute)]">Chargement de ton espace…</p>
        </div>
      </div>
    );
  }

  // 2) Signed out → login / register gate
  if (!firebaseUser) {
    return (
      <AuthGate
        mode="unlock"
        profile={profile}
        isDark={isDark}
        onToggleDark={handleToggleDark}
        palette={palette}
        onSelectPalette={handleSelectPalette}
        onPendingDisplayName={(displayName) => {
          pendingDisplayNameRef.current = displayName;
        }}
      />
    );
  }

  // 3) Signed in via email/password but email not yet verified
  if (!firebaseUser.emailVerified) {
    return (
      <AuthGate
        mode="verify"
        profile={profile}
        firebaseUser={firebaseUser}
        isDark={isDark}
        onToggleDark={handleToggleDark}
        palette={palette}
        onSelectPalette={handleSelectPalette}
        onVerificationChecked={(updatedUser) => {
          setFirebaseUser(updatedUser);
          setVerifyTick((t) => t + 1);
        }}
      />
    );
  }

  // 4) Syncing initial account data
  if (!cloudReady) {
    return (
      <div className="relative min-h-screen app-backdrop flex items-center justify-center p-6">
        <AppBackground variant="app" />
        <div className="relative z-10 rounded-3xl card-elevated px-8 py-6 text-center">
          <div className="text-base font-semibold text-[var(--fg)]">Synchronisation en cours…</div>
          <p className="mt-1 text-xs text-[var(--mute)]">Récupération de tes données.</p>
        </div>
      </div>
    );
  }

  const txCount = flattenTransactions(state).length;
  const formattedToday = new Date().toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="relative min-h-screen app-backdrop text-[var(--fg)] flex flex-col lg:flex-row">
      <AppBackground variant="app" />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-[var(--line)] bg-[var(--sidebar)]/92 backdrop-blur-sm sticky top-0 h-screen z-20">
        <div className="px-5 py-6">
          <button
            type="button"
            onClick={() => setView('bord')}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[var(--fg)] whitespace-nowrap"
          >
            <BrandMark />
            <span>Mes ressources</span>
          </button>
        </div>

        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 space-y-6">
          <div>
            <div className="px-3 mb-2 text-[11px] font-medium text-[var(--mute)]">
              Menu
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => MENU_KEYS.includes(item.key)).map((item) => {
                const Icon = NAV_ICONS[item.key];
                const active = view === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setView(item.key)}
                    className={`relative w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-colors whitespace-nowrap ${
                      active
                        ? 'font-semibold text-[var(--fg)] bg-[var(--surface-subtle)]'
                        : 'font-medium text-[var(--mute)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--navy)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="inline-flex items-center gap-3">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--navy)]' : ''}`}
                        strokeWidth={active ? 2.1 : 1.75}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.key === 'saisir' && txCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-[var(--mute)]">
                        {txCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </aside>

      {/* Mobile / Tablet Sticky Header */}
      <div className="lg:hidden sticky top-0 z-20 bg-[var(--sidebar)]/92 backdrop-blur-sm border-b border-[var(--line)]">
        <header className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] transition-colors hover:bg-[var(--surface-subtle)] shrink-0"
            >
              <Menu className="w-5 h-5" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => {
                setView('bord');
                setMobileMenuOpen(false);
              }}
              className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-[var(--fg)] whitespace-nowrap shrink-0"
            >
              <BrandMark />
              <span>Mes ressources</span>
            </button>
          </div>
          <ProfileMenu
            compact
            profile={profile}
            isDark={isDark}
            onToggleDark={handleToggleDark}
            palette={palette}
            onSelectPalette={handleSelectPalette}
            onOpenSettings={() => setView('donnees')}
            onUpdateProfile={handleUpdateProfile}
            onSignOut={() => void handleSignOut()}
          />
        </header>
      </div>

      {/* Mobile / Tablet Hamburger Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navigation"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex flex-col w-72 max-w-[82vw] h-full bg-[var(--sidebar)] border-r border-[var(--line)] shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-[var(--line)]">
              <button
                type="button"
                onClick={() => {
                  setView('bord');
                  setMobileMenuOpen(false);
                }}
                className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-[var(--fg)] whitespace-nowrap"
              >
                <BrandMark />
                <span>Mes ressources</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fermer le menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--mute)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={2} />
              </button>
            </div>

            <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-4">
              <div className="px-3 mb-2 text-[11px] font-medium text-[var(--mute)]">
                Menu
              </div>
              <div className="space-y-1">
                {NAV_ITEMS.filter((item) => MENU_KEYS.includes(item.key)).map((item) => {
                  const Icon = NAV_ICONS[item.key];
                  const active = view === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => {
                        setView(item.key);
                        setMobileMenuOpen(false);
                      }}
                      className={`relative w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-sm transition-colors whitespace-nowrap min-h-[46px] ${
                        active
                          ? 'font-semibold text-[var(--fg)] bg-[var(--surface-subtle)]'
                          : 'font-medium text-[var(--mute)] hover:text-[var(--fg)] hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      {active && (
                        <span
                          className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[var(--navy)]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="inline-flex items-center gap-3">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--navy)]' : ''}`}
                          strokeWidth={active ? 2.1 : 1.75}
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.key === 'saisir' && txCount > 0 && (
                        <span className="font-mono text-[11px] tabular-nums text-[var(--mute)]">
                          {txCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Desktop Top Header Bar */}
        <header className="hidden lg:flex items-center justify-between gap-6 border-b border-[var(--line)] bg-[var(--surface)]/88 backdrop-blur-sm px-8 py-3.5 sticky top-0 z-10">
          <form onSubmit={handleGlobalSearchSubmit} className="relative w-full max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--mute)]"
              strokeWidth={1.75}
            />
            <input
              ref={searchInputRef}
              type="search"
              aria-label="Rechercher une opération"
              placeholder="Rechercher une opération…"
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                if (view !== 'saisir' && e.target.value.trim().length > 0) {
                  setView('saisir');
                }
              }}
              className="w-full rounded-full border border-[var(--line)] bg-[var(--bg)] pl-10 pr-14 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--mute)] min-h-[40px]"
            />
            <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-[var(--line)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--mute)]">
              ⌘K
            </kbd>
          </form>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-medium text-[var(--mute)] whitespace-nowrap capitalize">
              {formattedToday}
            </span>
            <ProfileMenu
              profile={profile}
              isDark={isDark}
              onToggleDark={handleToggleDark}
              palette={palette}
              onSelectPalette={handleSelectPalette}
              onOpenSettings={() => setView('donnees')}
              onUpdateProfile={handleUpdateProfile}
              onSignOut={() => void handleSignOut()}
            />
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1260px] mx-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {storageError && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-[var(--bad)] bg-[var(--bad-soft)] px-4 py-3 text-sm text-[var(--bad)]"
            >
              {storageError}
            </div>
          )}

          {view !== 'bord' && (
            <div className="mb-4">
              <button
                type="button"
                onClick={() => setView('bord')}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--fg)] transition-colors hover:bg-[var(--surface-subtle)] hover:border-[var(--navy)]/40 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[var(--navy)]" strokeWidth={2.25} />
                Retour au tableau de bord
              </button>
            </div>
          )}

          {view === 'bord' && (
            <DashboardView
              state={state}
              profile={profile}
              palette={palette}
              period={period}
              onPeriodChange={setPeriod}
              onNavigate={setView}
              onAddTx={handleAddTx}
              onDeleteTx={handleDeleteTx}
            />
          )}

          {view === 'saisir' && (
            <TransactionsView
              state={state}
              searchQuery={globalSearch}
              onSearchQueryChange={setGlobalSearch}
              onAdd={handleAddTx}
              onDelete={handleDeleteTx}
            />
          )}

          {view === 'objectifs' && (
            <GoalsBudgetsView
              state={state}
              onAddGoal={handleAddGoal}
              onAdvanceGoal={handleAdvanceGoal}
              onDeleteGoal={handleDeleteGoal}
              onSetBudget={handleSetBudget}
            />
          )}

          {view === 'dettes' && (
            <DebtsView
              state={state}
              onAddDebt={handleAddDebt}
              onPayDebt={handlePayDebt}
              onFlipDebt={handleFlipDebt}
              onDeleteDebt={handleDeleteDebt}
            />
          )}

          {view === 'journee' && (
            <DayPlanView
              state={state}
              profile={profile}
              palette={palette}
              onAddActivity={handleAddActivity}
              onEditActivity={handleEditActivity}
              onToggleActivity={handleToggleActivity}
              onDeleteActivity={handleDeleteActivity}
              onCopyPreviousDay={handleCopyPreviousDay}
              onAddTx={handleAddTx}
              onDeleteTx={handleDeleteTx}
            />
          )}

          {view === 'donnees' && (
            <DataView
              state={state}
              profile={profile}
              palette={palette}
              isDark={isDark}
              isPasswordProvider={isPasswordProvider}
              onUpdateProfile={handleUpdateProfile}
              onSignOut={() => void handleSignOut()}
              onSelectPalette={handleSelectPalette}
              onToggleDark={handleToggleDark}
              onImportJson={handleImportJson}
              onExportJson={handleExportJson}
              onResetAll={handleResetAll}
            />
          )}
        </main>
      </div>

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
