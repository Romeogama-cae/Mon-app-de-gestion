import { Camera, Check, Database, LogOut, Moon, Sun, Trash2 } from 'lucide-react';
import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { AuthProfile, getInitials, resizeProfileImage } from '../lib/auth';
import { PALETTES, PaletteKey } from './ThemeControls';

interface ProfileMenuProps {
  profile: AuthProfile;
  isDark: boolean;
  onToggleDark: () => void;
  palette: PaletteKey;
  onSelectPalette: (palette: PaletteKey) => void;
  onOpenSettings: () => void;
  onUpdateProfile: (next: AuthProfile, message: string) => void;
  onSignOut: () => void;
  compact?: boolean;
}

export function ProfileMenu({
  profile,
  isDark,
  onToggleDark,
  palette,
  onSelectPalette,
  onOpenSettings,
  onUpdateProfile,
  onSignOut,
  compact = false,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setPhotoError(null);
      return;
    }
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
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
        'Photo de profil mise à jour.'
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

  const currentPalette = PALETTES.find((p) => p.key === palette) || PALETTES[0];

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Ouvrir le menu du profil"
        className={`inline-flex items-center gap-2.5 rounded-full transition-opacity hover:opacity-85 whitespace-nowrap focus:outline-none focus-visible:opacity-80 ${
          compact ? 'p-0' : 'py-0.5 pr-1'
        }`}
      >
        <span
          className="inline-flex h-9 w-9 items-center justify-center rounded-full overflow-hidden text-xs font-bold text-white shrink-0"
          style={
            profile.avatarDataUrl
              ? undefined
              : {
                  background:
                    'linear-gradient(145deg, var(--hero-grad-from), var(--hero-grad-to))',
                }
          }
          aria-hidden="true"
        >
          {profile.avatarDataUrl ? (
            <img
              src={profile.avatarDataUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            getInitials(profile.displayName)
          )}
        </span>
        {!compact && (
          <span className="text-xs font-semibold text-[var(--fg)] max-w-[130px] truncate">
            {profile.displayName}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-40 w-72 rounded-2xl card-elevated p-3 space-y-3"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handlePhotoChange}
            className="hidden"
          />

          {/* Identity header */}
          <div className="px-2 pt-1 pb-2.5 border-b border-[var(--line)] space-y-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title="Changer la photo de profil"
                aria-label="Changer la photo de profil"
                className="group relative inline-flex h-11 w-11 items-center justify-center rounded-full overflow-hidden text-xs font-bold text-white shrink-0 focus:outline-none"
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
                  <Camera className="w-4 h-4 text-white" strokeWidth={2} />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[var(--fg)] truncate">
                  {profile.displayName}
                </div>
                {profile.email && (
                  <div className="text-[11px] text-[var(--mute)] truncate">
                    {profile.email}
                  </div>
                )}
                <div className="flex items-center gap-2 mt-0.5">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="text-[11px] font-medium text-[var(--navy)] hover:underline"
                  >
                    {profile.avatarDataUrl ? 'Changer la photo' : 'Ajouter une photo'}
                  </button>
                  {profile.avatarDataUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      aria-label="Supprimer la photo de profil"
                      className="inline-flex items-center text-[11px] text-[var(--mute)] hover:text-[var(--bad)]"
                    >
                      <Trash2 className="w-3 h-3" strokeWidth={1.9} />
                    </button>
                  )}
                </div>
              </div>
            </div>
            {photoError && (
              <div role="alert" className="text-[11px] font-medium text-[var(--bad)]">
                {photoError}
              </div>
            )}
          </div>

          {/* Mode clair / sombre */}
          <div className="px-1 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--mute)]">Affichage</span>
              <div className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] p-0.5">
                <button
                  type="button"
                  onClick={() => isDark && onToggleDark()}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    !isDark
                      ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
                      : 'text-[var(--mute)] hover:text-[var(--fg)]'
                  }`}
                >
                  <Sun className="w-3 h-3" strokeWidth={2} />
                  Clair
                </button>
                <button
                  type="button"
                  onClick={() => !isDark && onToggleDark()}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    isDark
                      ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs'
                      : 'text-[var(--mute)] hover:text-[var(--fg)]'
                  }`}
                >
                  <Moon className="w-3 h-3" strokeWidth={2} />
                  Sombre
                </button>
              </div>
            </div>

            {/* Palettes */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--mute)]">Thème</span>
                <span className="font-medium text-[var(--fg)]">{currentPalette.label}</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {PALETTES.map((p) => {
                  const selected = p.key === palette;
                  return (
                    <button
                      key={p.key}
                      type="button"
                      title={p.label}
                      aria-label={`Palette ${p.label}`}
                      aria-pressed={selected}
                      onClick={() => onSelectPalette(p.key)}
                      className={`h-7 w-7 rounded-full transition-transform flex items-center justify-center mx-auto ${
                        selected
                          ? 'scale-110 ring-2 ring-offset-2 ring-[var(--navy)] ring-offset-[var(--surface)]'
                          : 'hover:scale-110'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${p.swatchFrom}, ${p.swatchTo})`,
                      }}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="border-t border-[var(--line)] pt-2 space-y-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-subtle)] transition-colors"
            >
              <Database className="w-4 h-4 text-[var(--navy)]" strokeWidth={1.8} />
              <span>Profil, sécurité et données</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--bad)] hover:bg-[var(--bad-soft)] transition-colors"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.8} />
              <span>Se déconnecter</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
