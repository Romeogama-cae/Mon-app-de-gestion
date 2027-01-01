import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  updatePassword,
} from 'firebase/auth';
import { Camera, Cloud, Eye, EyeOff, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { AuthProfile, getInitials, resizeProfileImage } from '../lib/auth';
import { auth } from '../lib/firebase';

interface SecurityCardProps {
  profile: AuthProfile;
  isPasswordProvider: boolean;
  onUpdateProfile: (next: AuthProfile, message: string) => void;
  onSignOut: () => void;
}

export function SecurityCard({
  profile,
  isPasswordProvider,
  onUpdateProfile,
  onSignOut,
}: SecurityCardProps) {
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNameInput(profile.displayName);
  }, [profile.displayName]);

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    try {
      const dataUrl = await resizeProfileImage(file);
      onUpdateProfile(
        {
          ...profile,
          initialized: true,
          avatarDataUrl: dataUrl,
          updatedAt: new Date().toISOString(),
        },
        'Photo de profil mise à jour et synchronisée.'
      );
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Impossible d'ajouter cette photo."
      );
    }
  };

  const handleRemovePhoto = () => {
    setPhotoError(null);
    onUpdateProfile(
      {
        ...profile,
        avatarDataUrl: undefined,
        updatedAt: new Date().toISOString(),
      },
      'Photo de profil supprimée.'
    );
  };

  const handleSaveName = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim().slice(0, 60) || 'Mon espace';
    onUpdateProfile(
      {
        ...profile,
        initialized: true,
        displayName: cleaned,
        updatedAt: new Date().toISOString(),
      },
      'Nom mis à jour et synchronisé.'
    );
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const user = auth.currentUser;
    if (!user || !user.email) {
      setError('Session expirée. Reconnecte-toi pour modifier ton mot de passe.');
      return;
    }
    if (newPwd.length < 6) {
      setError('Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setBusy(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPwd);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setNotice('Mot de passe modifié avec succès.');
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setError('Le mot de passe actuel est incorrect.');
      } else if (code === 'auth/weak-password') {
        setError('Le nouveau mot de passe est trop faible (min. 6 caractères).');
      } else if (code === 'auth/requires-recent-login') {
        setError('Reconnecte-toi puis réessaie de changer ton mot de passe.');
      } else {
        setError('Impossible de modifier le mot de passe pour le moment.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    setError(null);
    setNotice(null);
    const email = auth.currentUser?.email || profile.email;
    if (!email) {
      setError('Aucune adresse e-mail associée à ce compte.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setNotice(`Lien de réinitialisation envoyé à ${email}.`);
    } catch {
      setError("Impossible d'envoyer l'e-mail de réinitialisation.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl sm:rounded-3xl card-elevated p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl shrink-0"
            style={{
              backgroundColor: 'var(--ok-soft)',
              color: 'var(--ok)',
            }}
            aria-hidden="true"
          >
            <Cloud className="w-4.5 h-4.5" strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)]">
              Compte synchronisé &amp; Sécurité
            </h2>
            <p className="mt-0.5 text-xs text-[var(--mute)]">
              Tes données, ton thème et ta photo se synchronisent sur ordinateur et sur téléphone.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 text-[var(--bad)]" strokeWidth={2} />
          Se déconnecter
        </button>
      </div>

      {/* Photo & nom du profil */}
      <div className="border-t border-[var(--line)] pt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            title="Changer la photo de profil"
            aria-label="Choisir une photo de profil"
            className="group relative inline-flex h-16 w-16 items-center justify-center rounded-full overflow-hidden text-lg font-bold text-white shrink-0 focus:outline-none"
            style={
              profile.avatarDataUrl
                ? undefined
                : {
                    background:
                      'linear-gradient(145deg, var(--hero-grad-from), var(--hero-grad-to))',
                  }
            }
          >
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt={profile.displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(profile.displayName)
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera className="w-5 h-5 text-white" strokeWidth={2} />
            </span>
          </button>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handlePhotoSelect}
            className="hidden"
          />

          <div className="space-y-2 min-w-0">
            <div className="text-sm font-semibold text-[var(--fg)]">Photo de profil</div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-1.5 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-[var(--navy)]" strokeWidth={2} />
                {profile.avatarDataUrl ? 'Changer la photo' : 'Choisir une photo'}
              </button>
              {profile.avatarDataUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--bad)] hover:border-[var(--bad)] transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                  Supprimer
                </button>
              )}
            </div>
            {photoError && (
              <div role="alert" className="text-xs font-medium text-[var(--bad)]">
                {photoError}
              </div>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveName} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-name" className="text-xs font-medium text-[var(--mute)]">
                Nom affiché
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={60}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Mon espace"
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--fg)] min-h-[42px]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-email" className="text-xs font-medium text-[var(--mute)]">
                Adresse e-mail du compte
              </label>
              <input
                id="profile-email"
                type="email"
                value={profile.email || ''}
                readOnly
                className="rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-[var(--mute)] min-h-[42px] cursor-not-allowed"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-5 py-2 text-sm font-semibold text-[var(--fg)] hover:bg-[var(--surface-subtle)] min-h-[40px] whitespace-nowrap"
            >
              Enregistrer le profil
            </button>
          </div>
        </form>
      </div>

      {/* Mot de passe */}
      <div className="border-t border-[var(--line)] pt-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <ShieldCheck className="w-4 h-4 text-[var(--navy)]" strokeWidth={1.9} />
            <span>Modifier le mot de passe</span>
          </div>

          {isPasswordProvider && (
            <button
              type="button"
              onClick={() => setShowPwd((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--mute)] hover:text-[var(--fg)]"
            >
              {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPwd ? 'Masquer' : 'Afficher'}
            </button>
          )}
        </div>

        {isPasswordProvider ? (
          <form onSubmit={handleChangePassword} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="sec-cur" className="text-xs font-medium text-[var(--mute)]">
                  Mot de passe actuel
                </label>
                <input
                  id="sec-cur"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="sec-new" className="text-xs font-medium text-[var(--mute)]">
                  Nouveau mot de passe
                </label>
                <input
                  id="sec-new"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="Min. 6 caractères"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="sec-confirm" className="text-xs font-medium text-[var(--mute)]">
                  Confirmation
                </label>
                <input
                  id="sec-confirm"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="Répéter"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] min-h-[42px]"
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

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-[var(--acc)] px-5 py-2 text-sm font-semibold text-[var(--acc-fg)] hover:bg-[var(--acc-hover)] disabled:opacity-60 min-h-[40px] whitespace-nowrap"
              >
                {busy ? 'Enregistrement…' : 'Mettre à jour'}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleSendResetEmail}
                className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-subtle)] min-h-[40px] whitespace-nowrap"
              >
                Recevoir un lien par e-mail
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs leading-relaxed text-[var(--mute)]">
            Tu es connecté avec Google. La sécurité de ton mot de passe est gérée directement par
            ton compte Google.
          </p>
        )}
      </div>
    </section>
  );
}
