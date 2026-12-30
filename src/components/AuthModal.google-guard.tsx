import React, { useState } from 'react';
import type { GoogleAuthUser } from '../services/firebaseAuth';

export interface AuthModalProps {
  open: boolean;
  allowClose?: boolean;
  onGoogleSignIn?: () => Promise<GoogleAuthUser>;
  onClose: () => void;
  onAuthenticated: (user: {
    uid: string;
    name: string;
    email?: string;
    photoUrl?: string;
    provider?: 'google' | 'local' | 'anonymous';
    isAnonymous?: boolean;
    role?: 'admin' | 'member' | 'viewer';
  }) => void;
}

/**
 * Garante que um retorno válido do Google Auth nunca seja rebaixado para Visitante Anônimo.
 * Se o AuthModal.tsx do projeto já existir, aplique esta guarda no handler do botão Google.
 */
export async function executeGoogleSignInGuarded(
  onGoogleSignIn: () => Promise<GoogleAuthUser>,
  onAuthenticated: AuthModalProps['onAuthenticated'],
  setError: (msg: string | null) => void,
  setLoading: (loading: boolean) => void
): Promise<void> {
  setError(null);
  setLoading(true);
  try {
    const fbUser = await onGoogleSignIn();
    if (!fbUser || (!fbUser.uid && !fbUser.email)) {
      throw new Error('Retorno inválido do Google Auth.');
    }
    onAuthenticated({
      uid: fbUser.uid,
      name: fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'Usuário Google',
      email: fbUser.email || undefined,
      photoUrl: fbUser.photoURL || undefined,
      provider: 'google',
      isAnonymous: false,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Falha ao autenticar com o Google.';
    setError(message);
  } finally {
    setLoading(false);
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  allowClose = false,
  onGoogleSignIn,
  onClose,
  onAuthenticated,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true">
      <button
        type="button"
        disabled={loading || !onGoogleSignIn}
        onClick={() => {
          if (!onGoogleSignIn) return;
          void executeGoogleSignInGuarded(onGoogleSignIn, onAuthenticated, setError, setLoading);
        }}
      >
        {loading ? 'Conectando...' : 'Continuar com o Google'}
      </button>
      {error && <p role="alert">{error}</p>}
      {allowClose && (
        <button type="button" disabled={loading} onClick={onClose}>
          Fechar
        </button>
      )}
    </div>
  );
};
