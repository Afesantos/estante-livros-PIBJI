import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Camera,
  User,
  Mail,
  Lock,
  LogIn,
  Eye,
  EyeOff,
  ShieldAlert,
  Upload,
  Check,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { UserProfile } from '../types/cloud';
import {
  createAnonymousUser,
  hasLocalAccount,
  getAdminEmail,
  loginManualUser,
  registerGoogleUser,
  registerManualUser,
  verifyAdminPassword,
} from '../services/authService';
import {
  isFirebaseConfigured,
  sendPasswordResetToEmail,
  signInWithEmailPassword,
  signUpWithEmailPassword,
} from '../services/firebaseAuth';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
  /**
   * Gancho opcional para conectar seu Firebase Auth / Google Identity Services real.
   * Deve retornar { uid, displayName, email, photoURL }.
   */
  onGoogleSignIn?: () => Promise<{
    uid?: string;
    displayName?: string | null;
    email?: string | null;
    photoURL?: string | null;
  } | null>;
  allowClose?: boolean;
}

type AuthMode = 'register' | 'login' | 'forgot';

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
  onGoogleSignIn,
  allowClose = true,
}) => {
  const [mode, setMode] = useState<AuthMode>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setPhotoUrl(undefined);
    setErrorMsg(null);
    setSuccessMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open]);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const compressAvatarImage = (file: File, maxSize = 256, quality = 0.8): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Falha ao ler a imagem selecionada.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(typeof reader.result === 'string' ? reader.result : '');
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = typeof reader.result === 'string' ? reader.result : '';
      };
      reader.readAsDataURL(file);
    });

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Selecione um arquivo de imagem válido.');
      return;
    }
    try {
      const compressed = await compressAvatarImage(file, 256, 0.8);
      setPhotoUrl(compressed);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar a foto.');
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg(
        mode === 'login' ? 'Informe seu e-mail ou nome.' : 'Informe um e-mail válido.'
      );
      return;
    }
    if (mode !== 'login' && !cleanEmail.includes('@')) {
      setErrorMsg('Informe um e-mail válido.');
      return;
    }

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        if (isFirebaseConfigured()) {
          await sendPasswordResetToEmail(cleanEmail);
          setSuccessMsg(
            `Enviamos um link de redefinição de senha para ${cleanEmail}. Verifique sua caixa de entrada e spam.`
          );
        } else if (hasLocalAccount(cleanEmail)) {
          setErrorMsg(
            'O envio real de e-mail requer o Firebase Auth configurado (.env). Para esta conta local, crie um novo cadastro com o mesmo e-mail para atualizar a senha.'
          );
        } else {
          setErrorMsg(
            'Configure o Firebase Auth (.env) para enviar o link de recuperação de senha para o e-mail cadastrado.'
          );
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Não foi possível enviar o e-mail de redefinição de senha.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setErrorMsg('Informe seu nome completo.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('As senhas não coincidem.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        if (isFirebaseConfigured()) {
          const fbUser = await signUpWithEmailPassword({
            name,
            email: cleanEmail,
            password,
          });
          const registered = registerGoogleUser({
            ...fbUser,
            photoURL: photoUrl || fbUser.photoURL,
          });
          const user: UserProfile = {
            ...registered,
            isAnonymous: false,
          };
          await registerManualUser({
            name: name.trim() || user.name,
            email: cleanEmail,
            password,
            photoUrl: photoUrl || user.photoUrl,
          }).catch(() => {});
          onAuthenticated(user);
          return;
        }
        const user = await registerManualUser({
          name,
          email: cleanEmail,
          password,
          photoUrl,
        });
        onAuthenticated(user);
      } else {
        const adminEmail = getAdminEmail();
        const isAdminLogin =
          cleanEmail === adminEmail ||
          cleanEmail === 'administrador' ||
          cleanEmail === 'admin';

        if (isAdminLogin) {
          if (isFirebaseConfigured()) {
            try {
              const fbUser = await signInWithEmailPassword(adminEmail, password);
              const registered = registerGoogleUser({
                ...fbUser,
                email: fbUser.email || adminEmail,
              });
              const adminUser: UserProfile = {
                ...registered,
                name: name.trim() || registered.name || 'Administrador',
                email: adminEmail,
                photoUrl: photoUrl || registered.photoUrl,
                provider: 'manual',
                isAnonymous: false,
                role: 'admin',
              };
              onAuthenticated(adminUser);
              return;
            } catch (fbErr) {
              const okLocal = await verifyAdminPassword(password);
              if (!okLocal) {
                throw fbErr instanceof Error
                  ? fbErr
                  : new Error('Falha ao autenticar administrador no Firebase Auth.');
              }
              throw new Error(
                'Senha local válida, mas o Firebase Auth recusou o login do administrador. Verifique a senha da conta afesantos@hotmail.com no Firebase Console.'
              );
            }
          }

          const ok = await verifyAdminPassword(password);
          if (!ok) {
            throw new Error('Senha de Administrador incorreta.');
          }
          const adminUser: UserProfile = {
            uid: `admin-${adminEmail.replace(/[^a-z0-9]/g, '-')}`,
            name: name.trim() || 'Administrador',
            email: adminEmail,
            photoUrl,
            provider: 'manual',
            isAnonymous: false,
            role: 'admin',
            createdAt: new Date().toISOString(),
          };
          onAuthenticated(adminUser);
          return;
        }

        if (isFirebaseConfigured() && cleanEmail.includes('@')) {
          const fbUser = await signInWithEmailPassword(cleanEmail, password);
          const user = registerGoogleUser(fbUser);
          onAuthenticated(user);
          return;
        }
        const user = await loginManualUser(cleanEmail, password);
        onAuthenticated(user);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Falha ao autenticar. Tente novamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoadingGoogle(true);
    try {
      if (onGoogleSignIn) {
        const googleData = await onGoogleSignIn();
        if (!googleData) {
          setErrorMsg('Login com Google cancelado.');
          return;
        }
        if (!googleData.uid && !googleData.email) {
          setErrorMsg('Retorno inválido do Google Auth.');
          return;
        }
        const registered = registerGoogleUser({
          uid: googleData.uid || `google-${googleData.email}`,
          displayName: googleData.displayName ?? null,
          email: googleData.email ?? null,
          photoURL: googleData.photoURL ?? null,
        });
        const googleUser: UserProfile = {
          ...registered,
          provider: 'google',
          isAnonymous: false,
        };
        onAuthenticated(googleUser);
      } else {
        setErrorMsg(
          'Integração direta com Google ainda não configurada. Preencha nome, e-mail, senha e foto abaixo para entrar.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Falha ao entrar com Google.'
      );
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleAnonymousClick = () => {
    const anon = createAnonymousUser();
    onAuthenticated(anon);
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#1D221F]/65 backdrop-blur-[2px] p-3 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#E2D9C9] bg-[#FBF7F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#24473A]/10 text-[#24473A] flex items-center justify-center">
              {mode === 'forgot' ? (
                <KeyRound className="w-4 h-4" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="font-display text-lg font-semibold text-[#1D221F]"
              >
                {mode === 'forgot'
                  ? 'Recuperar senha'
                  : mode === 'login'
                    ? 'Entrar no Ex Libris'
                    : 'Acesso ao Ex Libris'}
              </h2>
              <p className="text-xs text-[#767E78]">
                {mode === 'forgot'
                  ? 'Enviaremos um link para o seu e-mail cadastrado'
                  : 'Cadastre-se, entre com Google ou navegue como anônimo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (allowClose) {
                onClose();
              } else {
                handleAnonymousClick();
              }
            }}
            className="p-2 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
            tabIndex={-1}
            aria-label={
              allowClose
                ? 'Fechar tela de acesso'
                : 'Fechar e entrar como Anônimo'
            }
            title={
              allowClose
                ? 'Fechar tela de acesso'
                : 'Fechar e entrar como Anônimo'
            }
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {mode !== 'forgot' && (
            <>
              {/* Login com Google */}
              <button
                type="button"
                onClick={handleGoogleClick}
                tabIndex={-1}
                disabled={loadingGoogle}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {loadingGoogle ? 'Conectando ao Google...' : 'Continuar com Google'}
              </button>

              {/* Alternância Cadastrar / Entrar */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F6F2EA] border border-[#E2D9C9]">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => switchMode('register')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-[#1D221F] shadow-xs'
                      : 'text-[#767E78] hover:text-[#1D221F]'
                  }`}
                >
                  Criar conta
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => switchMode('login')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-[#1D221F] shadow-xs'
                      : 'text-[#767E78] hover:text-[#1D221F]'
                  }`}
                >
                  Já tenho conta
                </button>
              </div>
            </>
          )}

          {/* Formulário manual: Foto, Nome, E-mail, Senha e Esqueci a senha */}
          <form onSubmit={handleManualSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-full border-2 border-[#D8CEBC] bg-[#F6F2EA] overflow-hidden flex items-center justify-center shrink-0">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt="Foto do usuário"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-7 h-7 text-[#767E78]" />
                    )}
                  </div>
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1D221F]">
                      Foto do usuário
                    </p>
                    <input
                      ref={fileInputRef}
                      tabIndex={-1}
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8CEBC] bg-white hover:bg-[#EFE9DE] text-[11px] font-semibold text-[#4B534E] cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Tirar / escolher foto
                      </button>
                      {photoUrl && (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setPhotoUrl(undefined)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[#9A2E26] hover:bg-[#FDF5F4] cursor-pointer"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#4B534E]">
                    <User className="w-3.5 h-3.5 text-[#767E78]" />
                    Nome completo
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D8CEBC] bg-white text-sm text-[#1D221F] focus:outline-none focus:ring-2 focus:ring-[#24473A]/25"
                  />
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#4B534E]">
                <Mail className="w-3.5 h-3.5 text-[#767E78]" />
                {mode === 'login' ? 'E-mail ou Nome' : 'E-mail'}
              </label>
              <input
                type={mode === 'login' ? 'text' : 'email'}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  mode === 'login' ? 'voce@exemplo.com ou seu nome' : 'voce@exemplo.com'
                }
                autoComplete={mode === 'login' ? 'username' : 'email'}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D8CEBC] bg-white text-sm text-[#1D221F] focus:outline-none focus:ring-2 focus:ring-[#24473A]/25"
              />
            </div>

            {mode !== 'forgot' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#4B534E]">
                    <Lock className="w-3.5 h-3.5 text-[#767E78]" />
                    Senha <span className="text-[#9A2E26]">*</span>
                  </label>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => switchMode('forgot')}
                    className="text-[11px] font-semibold text-[#24473A] hover:underline cursor-pointer"
                  >
                    Esqueci a senha
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-[#D8CEBC] bg-white text-sm text-[#1D221F] focus:outline-none focus:ring-2 focus:ring-[#24473A]/25"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#767E78] hover:text-[#1D221F] cursor-pointer"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div className="space-y-1">
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#4B534E]">
                  <Lock className="w-3.5 h-3.5 text-[#767E78]" />
                  Confirmar senha <span className="text-[#9A2E26]">*</span>
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D8CEBC] bg-white text-sm text-[#1D221F] focus:outline-none focus:ring-2 focus:ring-[#24473A]/25"
                />
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-[#E5B8B4] bg-[#FDF5F4] px-3 py-2 text-xs text-[#9A2E26]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-[#B8D4C5] bg-[#EEF6F1] px-3 py-2 text-xs text-[#1E4636]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              tabIndex={-1}
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#24473A] hover:bg-[#1B362C] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer shadow-xs"
            >
              {mode === 'forgot' ? (
                <>
                  <Mail className="w-4 h-4" />
                  {submitting ? 'Enviando...' : 'Enviar link de recuperação'}
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  {submitting
                    ? 'Aguarde...'
                    : mode === 'login'
                      ? 'Entrar'
                      : 'Criar conta / Entrar'}
                </>
              )}
            </button>

            {mode === 'forgot' && (
              <button
                type="button"
                tabIndex={-1}
                  onClick={() => switchMode('login')}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-[#4B534E] hover:text-[#1D221F] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar para o login
              </button>
            )}
          </form>

          {/* Modo Anônimo (somente leitura) */}
          {mode !== 'forgot' && (
            <div className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <Eye className="w-4 h-4 text-[#7D5211] shrink-0 mt-0.5" />
                <div className="text-xs text-[#4B534E] leading-relaxed">
                  <p className="font-semibold text-[#1D221F]">Entrar como Anônimo</p>
                  <p className="mt-0.5">
                    No modo anônimo você poderá visualizar <strong>somente as estantes compartilhadas</strong> e <strong>não poderá realizar cadastros</strong> ou alterações no app.
                  </p>
                </div>
              </div>
              <button
                type="button"
                tabIndex={-1}
                onClick={handleAnonymousClick}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#EFE9DE] text-[#1D221F] text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 rotate-90" />
                Continuar como Anônimo (somente leitura)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
