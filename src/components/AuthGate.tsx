import { FormEvent, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { CheckCircle2, Eye, EyeOff, Lock, LogOut, Mail, RefreshCw, User as UserIcon } from 'lucide-react';
import { AuthProfile, isValidEmail, normalizeEmail } from '../lib/auth';
import { auth, googleProvider } from '../lib/firebase';
import { AppBackground } from './AppBackground';
import { PaletteKey, ThemeControls } from './ThemeControls';

interface AuthGateProps {
  mode: 'setup' | 'unlock' | 'verify';
  profile: AuthProfile;
  firebaseUser?: User | null;
  isDark: boolean;
  onToggleDark: () => void;
  palette: PaletteKey;
  onSelectPalette: (palette: PaletteKey) => void;
  onPendingDisplayName?: (name: string) => void;
  onVerificationChecked?: (user: User) => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Adresse e-mail ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse e-mail. Connecte-toi plutôt.';
    case 'auth/invalid-email':
      return 'Adresse e-mail invalide.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Patiente quelques instants avant de réessayer.';
    case 'auth/network-request-failed':
      return 'Connexion Internet indisponible. Vérifie ton réseau et réessaie.';
    case 'auth/popup-closed-by-user':
      return 'Connexion Google annulée.';
    case 'auth/popup-blocked':
      return 'La fenêtre Google a été bloquée par le navigateur. Autorise les fenêtres pop-up.';
    case 'auth/operation-not-allowed':
      return "La connexion par e-mail et mot de passe n'est pas encore activée. Utilise Google ou active Email/Password dans la console Firebase.";
    case 'auth/user-disabled':
      return 'Ce compte a été désactivé.';
    default:
      return "Impossible d'effectuer cette opération. Réessaie dans un instant.";
  }
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthGate({
  mode: initialMode,
  profile,
  firebaseUser,
  isDark,
  onToggleDark,
  palette,
  onSelectPalette,
  onPendingDisplayName,
  onVerificationChecked,
}: AuthGateProps) {
  const [activeMode, setActiveMode] = useState<'setup' | 'unlock' | 'verify'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState(profile.email || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    setActiveMode(initialMode);
    setError(null);
    setNotice(null);
    if (initialMode !== 'verify') {
      setPassword('');
      setConfirm('');
    }
  }, [initialMode]);

  const switchMode = (next: 'setup' | 'unlock') => {
    setActiveMode(next);
    setError(null);
    setNotice(null);
    setPassword('');
    setConfirm('');
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setGoogleBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanName = name.trim().slice(0, 60);
    const cleanEmail = normalizeEmail(email);

    if (!cleanName) {
      setError('Saisis ton nom complet.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setError('Saisis une adresse e-mail valide.');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setBusy(true);
    try {
      onPendingDisplayName?.(cleanName);
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      await sendEmailVerification(cred.user);
      setNotice('Un lien de confirmation vient d’être envoyé à ton adresse e-mail.');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      setError('Saisis une adresse e-mail valide.');
      return;
    }
    if (!password) {
      setError('Saisis ton mot de passe.');
      return;
    }

    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      setPassword('');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setNotice(null);
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      setError("Saisis d'abord ton adresse e-mail ci-dessus pour recevoir un lien de réinitialisation.");
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setNotice(`Lien de réinitialisation envoyé à ${cleanEmail}. Vérifie aussi tes spams.`);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!firebaseUser) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await firebaseUser.reload();
      await firebaseUser.getIdToken(true);
      if (firebaseUser.emailVerified) {
        onVerificationChecked?.(firebaseUser);
      } else {
        setError("Ton adresse e-mail n'est pas encore confirmée. Clique sur le lien reçu par e-mail puis réessaie.");
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await sendEmailVerification(firebaseUser);
      setNotice('Nouvel e-mail de confirmation envoyé. Pense à vérifier tes spams.');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setNotice(null);
    try {
      await signOut(auth);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    }
  };

  return (
    <div className="relative min-h-screen auth-backdrop flex flex-col justify-between p-4 sm:p-6 transition-colors">
      <AppBackground variant="auth" />

      {/* Minimal top bar */}
      <div className="relative z-20 w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
        <span className="text-lg font-bold tracking-tight text-white">
          Mes ressources
        </span>

        <ThemeControls
          compact
          isDark={isDark}
          onToggleDark={onToggleDark}
          palette={palette}
          onSelectPalette={onSelectPalette}
        />
      </div>

      {/* Centered Card */}
      <div className="relative z-10 w-full max-w-[440px] mx-auto my-8">
        <div className="rounded-[28px] p-7 sm:p-9 shadow-2xl border border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur-md text-[var(--fg)] transition-colors">
          {activeMode === 'unlock' && profile.avatarDataUrl && (
            <div className="flex justify-center mb-4">
              <img
                src={profile.avatarDataUrl}
                alt={profile.displayName}
                className="h-16 w-16 rounded-full object-cover"
              />
            </div>
          )}

          {activeMode === 'verify' ? (
            <div className="space-y-5">
              <div className="flex justify-center">
                <span
                  className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--navy-soft)] text-[var(--navy)]"
                  aria-hidden="true"
                >
                  <Mail className="w-7 h-7" strokeWidth={1.85} />
                </span>
              </div>

              <div className="text-center space-y-2">
                <h1 className="text-2xl font-semibold tracking-tight text-[var(--fg)]">
                  Confirme ton e-mail
                </h1>
                <p className="text-sm text-[var(--mute)] leading-relaxed">
                  Un lien de confirmation a été envoyé à{' '}
                  <span className="font-semibold text-[var(--fg)]">
                    {firebaseUser?.email}
                  </span>
                  . Ouvre-le puis clique ci-dessous pour accéder à tes données sur tous tes appareils.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--bad-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--bad)]"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="rounded-xl bg-[var(--ok-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--ok)]"
                >
                  {notice}
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckVerification}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--acc)] px-5 py-3 text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] disabled:opacity-60 min-h-[46px]"
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                  {busy ? 'Vérification…' : "J'ai vérifié mon e-mail"}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerification}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-5 py-2.5 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface-subtle)] disabled:opacity-60 min-h-[44px]"
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.85} />
                  Renvoyer le lien
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-medium text-[var(--mute)] hover:text-[var(--fg)]"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.85} />
                  Se déconnecter
                </button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="text-center text-2xl font-semibold tracking-tight text-[var(--fg)]">
                {activeMode === 'unlock' ? 'Connexion' : 'Créer un compte'}
              </h1>

              <p className="mt-1.5 text-center text-xs text-[var(--mute)]">
                {activeMode === 'unlock'
                  ? 'Utilise le même identifiant sur ordinateur et sur téléphone pour retrouver toutes tes données.'
                  : 'Crée ton compte synchronisé pour retrouver tes données sur tous tes appareils.'}
              </p>

              {/* Google Sign-In button */}
              <div className="mt-6">
                <button
                  type="button"
                  disabled={busy || googleBusy}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--fg)] transition-colors hover:bg-[var(--surface-subtle)] disabled:opacity-60 min-h-[46px]"
                >
                  <GoogleIcon />
                  {googleBusy ? 'Connexion…' : 'Continuer avec Google'}
                </button>
              </div>

              <div className="relative my-5 flex items-center">
                <div className="flex-1 border-t border-[var(--line)]" />
                <span className="px-3 text-[11px] font-medium text-[var(--mute)]">ou par e-mail</span>
                <div className="flex-1 border-t border-[var(--line)]" />
              </div>

              {activeMode === 'unlock' ? (
                <form onSubmit={handleUnlockSubmit} className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="unlock-email" className="text-xs font-medium text-[var(--mute)]">
                      Adresse e-mail
                    </label>
                    <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 min-h-[50px] focus-within:ring-2 focus-within:ring-[var(--acc)]/50">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mr-3 bg-[var(--navy-soft)] text-[var(--navy)]"
                        aria-hidden="true"
                      >
                        <Mail className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <input
                        id="unlock-email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="nom@exemple.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-transparent py-2.5 text-sm text-[var(--fg)] outline-none placeholder:text-[var(--mute)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="unlock-pwd" className="text-xs font-medium text-[var(--mute)]">
                      Mot de passe
                    </label>
                    <div className="relative flex items-center rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 min-h-[50px] focus-within:ring-2 focus-within:ring-[var(--acc)]/50">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mr-3 bg-[var(--navy-soft)] text-[var(--navy)]"
                        aria-hidden="true"
                      >
                        <Lock className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <input
                        id="unlock-pwd"
                        type={showPwd ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        placeholder="Saisis ton mot de passe"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-transparent py-2.5 pr-9 text-sm text-[var(--fg)] outline-none placeholder:text-[var(--mute)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((s) => !s)}
                        aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--mute)] hover:text-[var(--fg)]"
                      >
                        {showPwd ? (
                          <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </button>
                    </div>

                    <div className="flex justify-end pt-0.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleForgotPassword}
                        className="text-xs font-medium text-[var(--navy)] hover:underline disabled:opacity-60"
                      >
                        Mot de passe oublié ?
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[var(--bad-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--bad)]"
                    >
                      {error}
                    </div>
                  )}

                  {notice && (
                    <div
                      role="status"
                      className="rounded-xl bg-[var(--ok-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--ok)]"
                    >
                      {notice}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || googleBusy}
                    className="w-full rounded-xl bg-[var(--acc)] px-5 py-3 text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] disabled:opacity-60 min-h-[46px]"
                  >
                    {busy ? 'Connexion…' : 'Se connecter'}
                  </button>

                  <p className="text-center text-xs pt-1 text-[var(--mute)]">
                    Pas encore de compte ?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('setup')}
                      className="font-semibold text-[var(--navy)] hover:underline"
                    >
                      Créer un compte
                    </button>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleSetupSubmit} className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="setup-name" className="text-xs font-medium text-[var(--mute)]">
                      Nom complet
                    </label>
                    <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 min-h-[50px] focus-within:ring-2 focus-within:ring-[var(--acc)]/50">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mr-3 bg-[var(--navy-soft)] text-[var(--navy)]"
                        aria-hidden="true"
                      >
                        <UserIcon className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <input
                        id="setup-name"
                        type="text"
                        required
                        maxLength={60}
                        placeholder="Ex. Marie Kabongo"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-transparent py-2.5 text-sm text-[var(--fg)] outline-none placeholder:text-[var(--mute)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="setup-email" className="text-xs font-medium text-[var(--mute)]">
                      Adresse e-mail
                    </label>
                    <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 min-h-[50px] focus-within:ring-2 focus-within:ring-[var(--acc)]/50">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mr-3 bg-[var(--navy-soft)] text-[var(--navy)]"
                        aria-hidden="true"
                      >
                        <Mail className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <input
                        id="setup-email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="nom@exemple.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-transparent py-2.5 text-sm text-[var(--fg)] outline-none placeholder:text-[var(--mute)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="setup-pwd" className="text-xs font-medium text-[var(--mute)]">
                      Mot de passe
                    </label>
                    <div className="relative flex items-center rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 min-h-[50px] focus-within:ring-2 focus-within:ring-[var(--acc)]/50">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mr-3 bg-[var(--navy-soft)] text-[var(--navy)]"
                        aria-hidden="true"
                      >
                        <Lock className="w-4 h-4" strokeWidth={1.85} />
                      </span>
                      <input
                        id="setup-pwd"
                        type={showPwd ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        placeholder="Minimum 6 caractères"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-transparent py-2.5 pr-9 text-sm text-[var(--fg)] outline-none placeholder:text-[var(--mute)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((s) => !s)}
                        aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--mute)] hover:text-[var(--fg)]"
                      >
                        {showPwd ? (
                          <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="setup-confirm" className="text-xs font-medium text-[var(--mute)]">
                      Confirmer le mot de passe
                    </label>
                    <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 min-h-[50px] focus-within:ring-2 focus-within:ring-[var(--acc)]/50">
                      <input
                        id="setup-confirm"
                        type={showPwd ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        placeholder="Saisis à nouveau le mot de passe"
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        className="w-full bg-transparent py-2.5 text-sm text-[var(--fg)] outline-none placeholder:text-[var(--mute)]"
                      />
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[var(--bad-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--bad)]"
                    >
                      {error}
                    </div>
                  )}

                  {notice && (
                    <div
                      role="status"
                      className="rounded-xl bg-[var(--ok-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--ok)]"
                    >
                      {notice}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || googleBusy}
                    className="w-full rounded-xl bg-[var(--acc)] px-5 py-3 text-sm font-semibold text-[var(--acc-fg)] transition-colors hover:bg-[var(--acc-hover)] disabled:opacity-60 min-h-[46px]"
                  >
                    {busy ? 'Création…' : 'Créer mon compte'}
                  </button>

                  <p className="text-center text-xs pt-1 text-[var(--mute)]">
                    Déjà un compte ?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('unlock')}
                      className="font-semibold text-[var(--navy)] hover:underline"
                    >
                      Se connecter
                    </button>
                  </p>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Bottom spacer */}
      <div className="relative z-10 w-full max-w-5xl mx-auto h-4" aria-hidden="true" />
    </div>
  );
}
