import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'Une erreur inattendue est survenue. Recharge la page pour continuer.';
    if (error.message) {
      if (error.message.includes('permission-denied') || error.message.includes('PERMISSION_DENIED')) {
        readable = "Accès refusé à tes données en ligne. Vérifie que ton adresse e-mail est bien confirmée puis reconnecte-toi.";
      } else if (error.message.includes('offline') || error.message.includes('unavailable')) {
        readable = 'Connexion au serveur indisponible. Vérifie ta connexion Internet et réessaie.';
      }
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled app error:', error, info.componentStack);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl card-elevated p-7 text-center space-y-4">
            <h1 className="text-xl font-bold tracking-tight">Oups, un problème est survenu</h1>
            <p className="text-sm text-[var(--mute)] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-[var(--acc)] px-6 py-2.5 text-sm font-semibold text-[var(--acc-fg)] hover:bg-[var(--acc-hover)]"
            >
              Recharger l&apos;application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
