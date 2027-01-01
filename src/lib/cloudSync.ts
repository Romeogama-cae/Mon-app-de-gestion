import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { PaletteKey, VALID_PALETTE_KEYS } from '../components/ThemeControls';
import { Activity, AppState, Debt, Goal, MetaData, Transaction } from '../types';
import { isValidEmail, normalizeEmail } from './auth';
import { db, handleFirestoreError, OperationType } from './firebase';

const MONTH_KEY_REGEX = /^\d{4}-\d{2}$/;
const AVATAR_DATA_URL_REGEX = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_LEN = 120_000;
const MAX_MONTH_DOCS = 36;

export interface CloudUserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  avatarDataUrl: string | null;
  palette: PaletteKey;
  isDark: boolean;
}

export interface CloudInitialSnapshot {
  hasMeta: boolean;
  monthKeys: string[];
  state: AppState;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeDisplayName(raw: string | null | undefined, fallback = 'Mon espace'): string {
  const cleaned = (raw || '').trim().slice(0, 60);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeEmailValue(raw: string | null | undefined): string {
  const cleaned = normalizeEmail(raw || '');
  return isValidEmail(cleaned) ? cleaned : 'utilisateur@exemple.com';
}

function sanitizeAvatarValue(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length > 0 && raw.length <= MAX_AVATAR_LEN && AVATAR_DATA_URL_REGEX.test(raw)) {
    return raw;
  }
  return null;
}

function sanitizePaletteValue(raw: unknown): PaletteKey {
  if (typeof raw === 'string' && VALID_PALETTE_KEYS.includes(raw as PaletteKey)) {
    return raw as PaletteKey;
  }
  return 'emerald';
}

function sanitizeMeta(meta: MetaData): MetaData {
  const goals: Goal[] = (Array.isArray(meta.goals) ? meta.goals : [])
    .slice(0, 200)
    .map((g) => stripUndefined({ ...g }));
  const debts: Debt[] = (Array.isArray(meta.debts) ? meta.debts : [])
    .slice(0, 200)
    .map((d) => stripUndefined({ ...d }));
  const budgets: Record<string, number> = {};
  if (meta.budgets && typeof meta.budgets === 'object') {
    for (const [k, v] of Object.entries(meta.budgets).slice(0, 100)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        budgets[k] = v;
      }
    }
  }
  return { goals, debts, budgets };
}

function sanitizeItems(items: Transaction[]): Transaction[] {
  return (Array.isArray(items) ? items : [])
    .slice(0, 1000)
    .map((item) => stripUndefined({ ...item }));
}

function sanitizeDays(days: Record<string, Activity[]>): Record<string, Activity[]> {
  const out: Record<string, Activity[]> = {};
  if (!days || typeof days !== 'object') return out;
  for (const [dateKey, list] of Object.entries(days).slice(0, 32)) {
    if (!Array.isArray(list) || list.length === 0) continue;
    out[dateKey] = list.map((a) => stripUndefined({ ...a }));
  }
  return out;
}

function parseCloudProfile(uid: string, data: Record<string, unknown>): CloudUserProfile {
  return {
    ownerId: uid,
    displayName: sanitizeDisplayName(
      typeof data.displayName === 'string' ? data.displayName : undefined
    ),
    email: sanitizeEmailValue(typeof data.email === 'string' ? data.email : undefined),
    avatarDataUrl: sanitizeAvatarValue(data.avatarDataUrl),
    palette: sanitizePaletteValue(data.palette),
    isDark: Boolean(data.isDark),
  };
}

export async function loadUserCloudProfile(uid: string): Promise<CloudUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return parseCloudProfile(uid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserCloudProfile(
  user: User,
  options: {
    fallbackName?: string;
    palette: PaletteKey;
    isDark: boolean;
    avatarDataUrl?: string | null;
  }
): Promise<CloudUserProfile> {
  const existing = await loadUserCloudProfile(user.uid);
  if (existing) return existing;

  const path = `users/${user.uid}`;
  const displayName = sanitizeDisplayName(
    user.displayName || options.fallbackName || user.email?.split('@')[0]
  );
  const email = sanitizeEmailValue(user.email);
  const avatarDataUrl = sanitizeAvatarValue(options.avatarDataUrl);
  const palette = sanitizePaletteValue(options.palette);
  const isDark = Boolean(options.isDark);

  try {
    await setDoc(doc(db, 'users', user.uid), {
      ownerId: user.uid,
      displayName,
      email,
      avatarDataUrl,
      palette,
      isDark,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ownerId: user.uid, displayName, email, avatarDataUrl, palette, isDark };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserCloudProfile(
  uid: string,
  updates: Partial<{
    displayName: string;
    email: string;
    avatarDataUrl: string | null;
    palette: PaletteKey;
    isDark: boolean;
  }>
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) {
    payload.displayName = sanitizeDisplayName(updates.displayName);
  }
  if (updates.email !== undefined) {
    payload.email = sanitizeEmailValue(updates.email);
  }
  if (updates.avatarDataUrl !== undefined) {
    payload.avatarDataUrl = sanitizeAvatarValue(updates.avatarDataUrl);
  }
  if (updates.palette !== undefined) {
    payload.palette = sanitizePaletteValue(updates.palette);
  }
  if (updates.isDark !== undefined) {
    payload.isDark = Boolean(updates.isDark);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchInitialCloudData(uid: string): Promise<CloudInitialSnapshot> {
  const metaPath = `users/${uid}/data/meta`;
  const monthsPath = `users/${uid}/months`;
  try {
    const metaSnap = await getDoc(doc(db, 'users', uid, 'data', 'meta'));
    const hasMeta = metaSnap.exists();
    const metaData = hasMeta ? (metaSnap.data() as Partial<MetaData>) : {};
    const meta: MetaData = sanitizeMeta({
      goals: Array.isArray(metaData.goals) ? metaData.goals : [],
      debts: Array.isArray(metaData.debts) ? metaData.debts : [],
      budgets: metaData.budgets && typeof metaData.budgets === 'object' ? metaData.budgets : {},
    });

    const monthsQuery = query(
      collection(db, 'users', uid, 'months'),
      where('ownerId', '==', uid),
      limit(MAX_MONTH_DOCS)
    );
    const monthsSnap = await getDocs(monthsQuery);
    const tx: AppState['tx'] = {};
    const days: AppState['days'] = {};
    const monthKeys: string[] = [];

    monthsSnap.forEach((docSnap) => {
      const mKey = docSnap.id;
      if (!MONTH_KEY_REGEX.test(mKey)) return;
      monthKeys.push(mKey);
      const data = docSnap.data() as { items?: Transaction[]; days?: Record<string, Activity[]> };
      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length > 0) tx[mKey] = items;
      if (data.days && typeof data.days === 'object') {
        const cleanDays = sanitizeDays(data.days);
        if (Object.keys(cleanDays).length > 0) days[mKey] = cleanDays;
      }
    });

    return { hasMeta, monthKeys, state: { tx, days, meta } };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${metaPath} | ${monthsPath}`);
  }
}

export async function saveCloudMeta(uid: string, meta: MetaData): Promise<void> {
  const path = `users/${uid}/data/meta`;
  const clean = sanitizeMeta(meta);
  try {
    await setDoc(doc(db, 'users', uid, 'data', 'meta'), {
      ownerId: uid,
      goals: clean.goals,
      debts: clean.debts,
      budgets: clean.budgets,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudMonth(
  uid: string,
  monthKey: string,
  items: Transaction[],
  days: Record<string, Activity[]>
): Promise<void> {
  if (!MONTH_KEY_REGEX.test(monthKey)) return;
  const cleanItems = sanitizeItems(items);
  const cleanDays = sanitizeDays(days);

  if (cleanItems.length === 0 && Object.keys(cleanDays).length === 0) {
    await deleteCloudMonth(uid, monthKey);
    return;
  }

  const path = `users/${uid}/months/${monthKey}`;
  try {
    await setDoc(doc(db, 'users', uid, 'months', monthKey), {
      ownerId: uid,
      monthKey,
      items: cleanItems,
      days: cleanDays,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudMonth(uid: string, monthKey: string): Promise<void> {
  if (!MONTH_KEY_REGEX.test(monthKey)) return;
  const path = `users/${uid}/months/${monthKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'months', monthKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function migrateLocalStateToCloud(uid: string, localState: AppState): Promise<void> {
  const monthKeys = new Set<string>([
    ...Object.keys(localState.tx),
    ...Object.keys(localState.days),
  ]);
  await saveCloudMeta(uid, localState.meta);
  for (const mKey of monthKeys) {
    if (!MONTH_KEY_REGEX.test(mKey)) continue;
    const items = localState.tx[mKey] || [];
    const days = localState.days[mKey] || {};
    if (items.length > 0 || Object.keys(days).length > 0) {
      await saveCloudMonth(uid, mKey, items, days);
    }
  }
}

export async function clearCloudUserData(uid: string, knownMonthKeys: string[]): Promise<void> {
  await saveCloudMeta(uid, { goals: [], debts: [], budgets: {} });
  for (const mKey of knownMonthKeys) {
    if (MONTH_KEY_REGEX.test(mKey)) {
      await deleteCloudMonth(uid, mKey);
    }
  }
}

export interface CloudSyncCallbacks {
  onProfile: (profile: CloudUserProfile) => void;
  onMeta: (meta: MetaData) => void;
  onMonths: (tx: AppState['tx'], days: AppState['days']) => void;
  onError: (message: string) => void;
}

export function subscribeUserCloudData(uid: string, callbacks: CloudSyncCallbacks): () => void {
  const unsubProfile = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      callbacks.onProfile(parseCloudProfile(uid, snap.data() as Record<string, unknown>));
    },
    (error) => {
      console.error('Firestore profile listener error:', error);
      callbacks.onError('Synchronisation du profil temporairement interrompue.');
    }
  );

  const unsubMeta = onSnapshot(
    doc(db, 'users', uid, 'data', 'meta'),
    (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      if (!snap.exists()) return;
      const data = snap.data() as Partial<MetaData>;
      callbacks.onMeta(
        sanitizeMeta({
          goals: Array.isArray(data.goals) ? data.goals : [],
          debts: Array.isArray(data.debts) ? data.debts : [],
          budgets: data.budgets && typeof data.budgets === 'object' ? data.budgets : {},
        })
      );
    },
    (error) => {
      console.error('Firestore meta listener error:', error);
      callbacks.onError('Synchronisation des objectifs et dettes interrompue.');
    }
  );

  const monthsQuery = query(
    collection(db, 'users', uid, 'months'),
    where('ownerId', '==', uid),
    limit(MAX_MONTH_DOCS)
  );
  const unsubMonths = onSnapshot(
    monthsQuery,
    (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const tx: AppState['tx'] = {};
      const days: AppState['days'] = {};
      snap.forEach((docSnap) => {
        const mKey = docSnap.id;
        if (!MONTH_KEY_REGEX.test(mKey)) return;
        const data = docSnap.data() as {
          items?: Transaction[];
          days?: Record<string, Activity[]>;
        };
        const items = Array.isArray(data.items) ? data.items : [];
        if (items.length > 0) tx[mKey] = items;
        if (data.days && typeof data.days === 'object') {
          const cleanDays = sanitizeDays(data.days);
          if (Object.keys(cleanDays).length > 0) days[mKey] = cleanDays;
        }
      });
      callbacks.onMonths(tx, days);
    },
    (error) => {
      console.error('Firestore months listener error:', error);
      callbacks.onError('Synchronisation des opérations interrompue.');
    }
  );

  return () => {
    unsubProfile();
    unsubMeta();
    unsubMonths();
  };
}
