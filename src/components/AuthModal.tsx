import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldAlert,
  CheckCircle2,
  KeyRound,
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

type AuthMode = 'login' | 'register' | 'forgot';

const REMEMBER_EMAIL_KEY = 'ex-libris:remember-email:v1';

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
  onGoogleSignIn,
  allowClose = true,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode('login');
    setName('');
    try {
      const saved = window.localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
      setEmail(saved);
      setRememberMe(true);
    } catch {
      setEmail('');
    }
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

  const persistRememberEmail = (value: string) => {
    try {
      if (rememberMe && value.trim()) {
        window.localStorage.setItem(REMEMBER_EMAIL_KEY, value.trim());
      } else {
        window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // Ignora falha de quota
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg(
        mode === 'login' ? 'Informe seu e-mail ou usuário.' : 'Informe um e-mail válido.'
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
          persistRememberEmail(cleanEmail);
          onAuthenticated(user);
          return;
        }
        const user = await registerManualUser({
          name,
          email: cleanEmail,
          password,
          photoUrl,
        });
        persistRememberEmail(cleanEmail);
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
              persistRememberEmail(adminEmail);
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
          persistRememberEmail(adminEmail);
          onAuthenticated(adminUser);
          return;
        }

        if (isFirebaseConfigured() && cleanEmail.includes('@')) {
          const fbUser = await signInWithEmailPassword(cleanEmail, password);
          const user = registerGoogleUser(fbUser);
          persistRememberEmail(cleanEmail);
          onAuthenticated(user);
          return;
        }
        const user = await loginManualUser(cleanEmail, password);
        persistRememberEmail(cleanEmail);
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
          'Integração direta com Google ainda não configurada. Entre com e-mail e senha acima.'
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

  const logoSrc = `${(import.meta.env.BASE_URL || '/estante-livros-PIBJI/').replace(/\/?$/, '/')}logo_app.png`;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#FAF7F2] sm:bg-[#1D221F]/60 sm:backdrop-blur-[2px] p-0 sm:p-4 no-print overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full min-h-screen sm:min-h-0 sm:max-w-[420px] sm:max-h-[94vh] bg-[#FAF7F2] sm:border sm:border-[#E2D9C9] sm:rounded-[28px] sm:shadow-2xl flex flex-col justify-between overflow-x-hidden overflow-y-auto px-5 py-6 sm:px-7 sm:py-7">
        {/* Decorative background books (subtle, bottom corners) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 70"
          className="pointer-events-none fixed sm:absolute bottom-0 left-0 w-24 h-14 text-[#E6DDD0]/80"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="4" y="14" width="12" height="54" rx="2" />
          <line x1="4" y1="24" x2="16" y2="24" />
          <line x1="4" y1="58" x2="16" y2="58" />
          <rect x="20" y="6" width="14" height="62" rx="2" />
          <line x1="20" y1="18" x2="34" y2="18" />
          <rect x="38" y="20" width="13" height="48" rx="2" transform="rotate(-12 38 68)" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 120 70"
          className="pointer-events-none fixed sm:absolute bottom-0 right-0 w-28 h-16 text-[#E6DDD0]/80"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="26" y="48" width="66" height="14" rx="2" />
          <rect x="34" y="34" width="54" height="14" rx="2" />
          <rect x="96" y="14" width="12" height="54" rx="2" />
          <rect x="110" y="24" width="8" height="44" rx="2" />
        </svg>

        <div className="relative z-10 flex flex-col">
          {/* Top back button */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => {
                if (mode !== 'login') {
                  switchMode('login');
                } else if (allowClose) {
                  onClose();
                } else {
                  handleAnonymousClick();
                }
              }}
              className="w-10 h-10 rounded-xl border border-[#D8CEBC] bg-[#FAF7F2] hover:bg-[#EFE9DE] text-[#1D221F] flex items-center justify-center transition-colors cursor-pointer"
              aria-label={
                mode !== 'login'
                  ? 'Voltar para o login'
                  : allowClose
                    ? 'Fechar tela de acesso'
                    : 'Entrar como visitante anônimo'
              }
              title={
                mode !== 'login'
                  ? 'Voltar para o login'
                  : allowClose
                    ? 'Fechar'
                    : 'Continuar como Anônimo'
              }
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            {mode === 'login' && (
              <button
                type="button"
                onClick={handleAnonymousClick}
                className="text-xs font-medium text-[#6B726C] hover:text-[#1E3A2F] transition-colors cursor-pointer"
              >
                Visitante (somente leitura)
              </button>
            )}
          </div>

          {/* Brand Header */}
          <div className="flex items-center justify-center gap-3 mt-1 mb-5">
            <img
              src={logoSrc}
              alt="Logo Ex Libris"
              className="w-12 h-12 rounded-2xl object-cover shadow-xs border border-[#E2D9C9] bg-[#1E3A2F] shrink-0"
            />
            <div className="text-left leading-tight">
              <div className="font-display text-2xl font-bold text-[#142B28] tracking-tight">
                Ex Libris
              </div>
              <div className="text-xs text-[#6B726C]">Seu acervo pessoal</div>
            </div>
          </div>

          {/* Title & Subtitle */}
          <div className="text-center mb-6">
            <h2
              id="auth-modal-title"
              className="text-[26px] leading-tight font-bold text-[#111512] tracking-tight"
            >
              {mode === 'forgot'
                ? 'Recuperar senha'
                : mode === 'register'
                  ? 'Criar conta'
                  : 'Bem-vindo de volta!'}
            </h2>
            <p className="mt-1.5 text-sm text-[#4B534E] leading-relaxed max-w-[300px] mx-auto">
              {mode === 'forgot'
                ? 'Enviaremos um link para o seu e-mail cadastrado.'
                : mode === 'register'
                  ? 'Cadastre-se para organizar suas estantes e leituras.'
                  : 'Acesse sua biblioteca para ver suas estantes e leituras.'}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleManualSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div className="flex items-center gap-3.5 pb-1">
                  <div className="w-14 h-14 rounded-full border-2 border-[#D8CEBC] bg-white overflow-hidden flex items-center justify-center shrink-0">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt="Foto do usuário"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-6 h-6 text-[#767E78]" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1D221F]">Foto do usuário</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8CEBC] bg-white hover:bg-[#EFE9DE] text-[11px] font-semibold text-[#4B534E] cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Escolher foto
                      </button>
                      {photoUrl && (
                        <button
                          type="button"
                          onClick={() => setPhotoUrl(undefined)}
                          className="text-[11px] font-medium text-[#9A2E26] hover:underline cursor-pointer"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <fieldset className="rounded-xl border border-[#8E9690] bg-transparent px-3.5 pb-2.5 pt-0.5 focus-within:border-[#C05A2C] focus-within:ring-1 focus-within:ring-[#C05A2C]/30 transition-colors">
                  <legend className="px-1.5 text-xs font-medium text-[#4B534E]">
                    Nome completo
                  </legend>
                  <div className="flex items-center gap-2.5">
                    <User className="w-5 h-5 text-[#2E3430] shrink-0" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Seu nome"
                      className="w-full bg-transparent text-sm text-[#1D221F] placeholder:text-[#767E78] focus:outline-none py-1"
                    />
                  </div>
                </fieldset>
              </>
            )}

            {/* E-mail ou Usuário (floating legend style) */}
            <fieldset className="rounded-xl border border-[#8E9690] bg-transparent px-3.5 pb-2.5 pt-0.5 focus-within:border-[#C05A2C] focus-within:ring-1 focus-within:ring-[#C05A2C]/30 transition-colors">
              <legend className="px-1.5 text-xs font-medium text-[#4B534E]">
                {mode === 'login' ? 'E-mail ou Usuário' : 'E-mail'}
              </legend>
              <div className="flex items-center gap-2.5">
                <Mail className="w-5 h-5 text-[#2E3430] shrink-0" />
                <input
                  type={mode === 'login' ? 'text' : 'email'}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="exemplo@email.com"
                  autoComplete={mode === 'login' ? 'username' : 'email'}
                  className="w-full bg-transparent text-sm text-[#1D221F] placeholder:text-[#767E78] focus:outline-none py-1"
                />
              </div>
            </fieldset>

            {mode !== 'forgot' && (
              <div>
                <fieldset className="rounded-xl border border-[#8E9690] bg-transparent px-3.5 pb-2.5 pt-0.5 focus-within:border-[#C05A2C] focus-within:ring-1 focus-within:ring-[#C05A2C]/30 transition-colors">
                  <legend className="px-1.5 text-xs font-medium text-[#4B534E]">
                    Senha
                  </legend>
                  <div className="flex items-center gap-2.5">
                    <Lock className="w-5 h-5 text-[#2E3430] shrink-0" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      className="w-full bg-transparent text-sm text-[#1D221F] placeholder:text-[#767E78] focus:outline-none py-1"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="p-0.5 text-[#2E3430] hover:text-[#111512] cursor-pointer shrink-0"
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </fieldset>

                {mode === 'login' && (
                  <div className="flex justify-end mt-1.5">
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-[#C05A2C] hover:underline cursor-pointer"
                    >
                      Esqueci minha senha
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === 'register' && (
              <fieldset className="rounded-xl border border-[#8E9690] bg-transparent px-3.5 pb-2.5 pt-0.5 focus-within:border-[#C05A2C] focus-within:ring-1 focus-within:ring-[#C05A2C]/30 transition-colors">
                <legend className="px-1.5 text-xs font-medium text-[#4B534E]">
                  Confirmar senha
                </legend>
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-5 h-5 text-[#2E3430] shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    autoComplete="new-password"
                    className="w-full bg-transparent text-sm text-[#1D221F] placeholder:text-[#767E78] focus:outline-none py-1"
                  />
                </div>
              </fieldset>
            )}

            {mode === 'login' && (
              <label className="flex items-center gap-2.5 text-sm text-[#1D221F] cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4.5 h-4.5 rounded border-[#4B534E] accent-[#C05A2C] cursor-pointer"
                />
                <span>Lembrar de mim</span>
              </label>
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
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[#C05A2C] hover:bg-[#A64A21] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              {mode === 'forgot'
                ? submitting
                  ? 'Enviando...'
                  : 'Enviar link de recuperação'
                : mode === 'register'
                  ? submitting
                    ? 'Criando conta...'
                    : 'Cadastrar'
                  : submitting
                    ? 'Entrando...'
                    : 'Entrar'}
            </button>
          </form>

          {/* Divider + Social buttons */}
          {mode !== 'forgot' && (
            <div className="mt-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px flex-1 bg-[#E2D9C9]" />
                <span className="text-xs font-medium text-[#4B534E] whitespace-nowrap">
                  ou continue com
                </span>
                <div className="h-px flex-1 bg-[#E2D9C9]" />
              </div>

              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={handleGoogleClick}
                  disabled={loadingGoogle}
                  className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-full border border-[#8E9690] bg-white hover:bg-[#F6F2EA] text-[#1D221F] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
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
                  {loadingGoogle ? 'Conectando...' : 'Continuar com Google'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer switch mode */}
        <div className="relative z-10 text-center pt-6 pb-1 text-sm text-[#1D221F]">
          {mode === 'login' && (
            <p>
              Não tem uma conta?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-semibold text-[#C05A2C] hover:underline cursor-pointer"
              >
                Cadastre-se
              </button>
            </p>
          )}
          {mode === 'register' && (
            <p>
              Já tem uma conta?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-semibold text-[#C05A2C] hover:underline cursor-pointer"
              >
                Entrar
              </button>
            </p>
          )}
          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="font-semibold text-[#C05A2C] hover:underline cursor-pointer"
            >
              Voltar para o login
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
