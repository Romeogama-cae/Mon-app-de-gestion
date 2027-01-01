export const AUTH_STORAGE_KEY = 'ressources-auth';
const DEFAULT_ITERATIONS = 210_000;

export interface AuthProfile {
  initialized: boolean;
  displayName: string;
  email?: string;
  avatarDataUrl?: string;
  hasPassword: boolean;
  passwordSalt?: string;
  passwordHash?: string;
  iterations?: number;
  updatedAt: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase().slice(0, 120);
}

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(normalizeEmail(value));
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024;
const AVATAR_DATA_URL_REGEX = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_URL_LENGTH = 110_000;

export function isValidAvatarDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_AVATAR_URL_LENGTH &&
    AVATAR_DATA_URL_REGEX.test(value)
  );
}

export function resizeProfileImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      reject(new Error('Format non pris en charge. Utilise une image JPG, PNG, WebP ou GIF.'));
      return;
    }
    if (file.size > MAX_IMAGE_FILE_BYTES) {
      reject(new Error('Image trop volumineuse (10 Mo maximum).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire l'image."));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('Image invalide ou corrompue.'));
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error("Impossible de traiter l'image."));
          return;
        }
        // Center-crop square
        const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = ((img.naturalWidth || img.width) - side) / 2;
        const sy = ((img.naturalHeight || img.height) - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        let dataUrl = canvas.toDataURL('image/webp', 0.74);
        if (!dataUrl.startsWith('data:image/webp;base64,')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.74);
        }
        if (dataUrl.length > MAX_AVATAR_URL_LENGTH) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.58);
        }
        if (!isValidAvatarDataUrl(dataUrl)) {
          reject(new Error("L'image compressée est trop grande."));
          return;
        }
        resolve(dataUrl);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function defaultAuthProfile(): AuthProfile {
  return {
    initialized: false,
    displayName: 'Mon espace',
    hasPassword: false,
    updatedAt: new Date().toISOString(),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function derivePasswordHash(
  password: string,
  saltBase64?: string,
  iterations: number = DEFAULT_ITERATIONS
): Promise<{ salt: string; hash: string; iterations: number }> {
  const encoder = new TextEncoder();
  const saltBytes = saltBase64
    ? base64ToBytes(saltBase64)
    : crypto.getRandomValues(new Uint8Array(16));

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltCopy = new Uint8Array(saltBytes.byteLength);
  saltCopy.set(saltBytes);

  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return {
    salt: bytesToBase64(saltCopy),
    hash: bytesToBase64(new Uint8Array(bits)),
    iterations,
  };
}

export async function verifyPassword(
  password: string,
  profile: AuthProfile
): Promise<boolean> {
  if (!profile.hasPassword || !profile.passwordSalt || !profile.passwordHash) {
    return true;
  }
  if (!password) return false;
  try {
    const iterations = profile.iterations || DEFAULT_ITERATIONS;
    const derived = await derivePasswordHash(password, profile.passwordSalt, iterations);
    return constantTimeEqual(
      base64ToBytes(derived.hash),
      base64ToBytes(profile.passwordHash)
    );
  } catch {
    return false;
  }
}

export async function buildAuthProfile(
  displayName: string,
  optionalPassword?: string,
  avatarDataUrl?: string,
  email?: string
): Promise<AuthProfile> {
  const cleanName = displayName.trim() || 'Mon espace';
  const cleanEmail = email ? normalizeEmail(email) : '';
  const validEmail = cleanEmail && isValidEmail(cleanEmail) ? cleanEmail : undefined;
  const trimmedPwd = optionalPassword || '';
  const validAvatar = isValidAvatarDataUrl(avatarDataUrl) ? avatarDataUrl : undefined;
  if (trimmedPwd.length > 0) {
    const derived = await derivePasswordHash(trimmedPwd);
    return {
      initialized: true,
      displayName: cleanName,
      email: validEmail,
      avatarDataUrl: validAvatar,
      hasPassword: true,
      passwordSalt: derived.salt,
      passwordHash: derived.hash,
      iterations: derived.iterations,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    initialized: true,
    displayName: cleanName,
    email: validEmail,
    avatarDataUrl: validAvatar,
    hasPassword: false,
    updatedAt: new Date().toISOString(),
  };
}

export function loadAuthProfile(): AuthProfile {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return defaultAuthProfile();
    const parsed = JSON.parse(raw) as Partial<AuthProfile>;
    if (!parsed || typeof parsed !== 'object') return defaultAuthProfile();
    const parsedEmail = typeof parsed.email === 'string' ? normalizeEmail(parsed.email) : '';
    return {
      initialized: Boolean(parsed.initialized),
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName.trim().slice(0, 60)
          : 'Mon espace',
      email: parsedEmail && isValidEmail(parsedEmail) ? parsedEmail : undefined,
      avatarDataUrl: isValidAvatarDataUrl(parsed.avatarDataUrl)
        ? parsed.avatarDataUrl
        : undefined,
      hasPassword: Boolean(
        parsed.hasPassword && parsed.passwordSalt && parsed.passwordHash
      ),
      passwordSalt:
        typeof parsed.passwordSalt === 'string' ? parsed.passwordSalt : undefined,
      passwordHash:
        typeof parsed.passwordHash === 'string' ? parsed.passwordHash : undefined,
      iterations:
        typeof parsed.iterations === 'number' && parsed.iterations >= 10_000
          ? parsed.iterations
          : DEFAULT_ITERATIONS,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return defaultAuthProfile();
  }
}

export function saveAuthProfile(profile: AuthProfile): boolean {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function clearAuthProfile(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'MR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
