import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  UserPlus,
  LogIn,
  EyeOff,
  X,
} from 'lucide-react';

export interface OnboardingModalProps {
  open: boolean;
  onStartRegister: () => void;
  onLoginExisting: () => void;
  onSkip: (dontShowAgain: boolean) => void;
}

interface SlideItem {
  badge: string;
  title: string;
  description: string;
  illustration: React.ReactNode;
}

const CatalogIllustration: React.FC = () => (
  <svg
    viewBox="0 0 360 180"
    className="w-full max-h-44 sm:max-h-52 object-contain"
    role="img"
    aria-label="Ilustração de estante de livros e leitura de ISBN"
  >
    <rect x="24" y="20" width="312" height="140" rx="20" fill="#24473A" fillOpacity="0.10" />
    <rect x="52" y="42" width="256" height="14" rx="7" fill="#24473A" />
    <rect x="52" y="124" width="256" height="14" rx="7" fill="#24473A" />
    <rect x="68" y="58" width="28" height="64" rx="5" fill="#B85C38" />
    <rect x="102" y="66" width="24" height="56" rx="5" fill="#24473A" fillOpacity="0.82" />
    <rect x="132" y="54" width="32" height="68" rx="5" fill="#C49A5A" />
    <rect x="170" y="64" width="26" height="58" rx="5" fill="#3A6353" />
    <rect x="202" y="60" width="30" height="62" rx="5" fill="#97482A" />
    <rect x="242" y="48" width="54" height="74" rx="10" fill="#FFFDF9" stroke="#24473A" strokeWidth="2.5" />
    <line x1="254" y1="66" x2="284" y2="66" stroke="#24473A" strokeWidth="3" strokeLinecap="round" />
    <line x1="254" y1="80" x2="280" y2="80" stroke="#B85C38" strokeWidth="3" strokeLinecap="round" />
    <line x1="254" y1="98" x2="284" y2="98" stroke="#767E78" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

const LoansIllustration: React.FC = () => (
  <svg
    viewBox="0 0 360 180"
    className="w-full max-h-44 sm:max-h-52 object-contain"
    role="img"
    aria-label="Ilustração de empréstimos de livros e etiquetas"
  >
    <rect x="24" y="20" width="312" height="140" rx="20" fill="#B85C38" fillOpacity="0.12" />
    <rect x="58" y="46" width="144" height="88" rx="14" fill="#FFFDF9" stroke="#B85C38" strokeWidth="2.5" />
    <circle cx="92" cy="76" r="16" fill="#24473A" fillOpacity="0.16" />
    <circle cx="92" cy="72" r="6" fill="#24473A" />
    <path d="M80 88c2-6 22-6 24 0" fill="#24473A" />
    <line x1="120" y1="68" x2="182" y2="68" stroke="#1D221F" strokeWidth="3" strokeLinecap="round" />
    <line x1="120" y1="84" x2="168" y2="84" stroke="#767E78" strokeWidth="2.5" strokeLinecap="round" />
    <rect x="120" y="100" width="62" height="16" rx="8" fill="#24473A" fillOpacity="0.18" />
    <path d="M226 56h68l18 34-18 34h-68z" fill="#24473A" />
    <circle cx="242" cy="90" r="6" fill="#FAF6F1" />
    <line x1="256" y1="80" x2="290" y2="80" stroke="#FAF6F1" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="256" y1="98" x2="284" y2="98" stroke="#FAF6F1" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

const OfflineThemeIllustration: React.FC = () => (
  <svg
    viewBox="0 0 360 180"
    className="w-full max-h-44 sm:max-h-52 object-contain"
    role="img"
    aria-label="Ilustração de modo claro, escuro e uso offline"
  >
    <rect x="24" y="20" width="312" height="140" rx="20" fill="#1D221F" fillOpacity="0.10" />
    <rect x="64" y="34" width="104" height="112" rx="14" fill="#FFFDF9" stroke="#D8CEBC" strokeWidth="2" />
    <circle cx="116" cy="68" r="18" fill="#E6A13C" />
    <line x1="82" y1="104" x2="150" y2="104" stroke="#1D221F" strokeWidth="3" strokeLinecap="round" />
    <line x1="92" y1="118" x2="140" y2="118" stroke="#767E78" strokeWidth="2.5" strokeLinecap="round" />
    <rect x="192" y="34" width="104" height="112" rx="14" fill="#1A211E" stroke="#3A4841" strokeWidth="2" />
    <path d="M254 54a20 20 0 1 0 10 34 16 16 0 0 1-10-34z" fill="#9FD3B8" />
    <line x1="210" y1="104" x2="278" y2="104" stroke="#F6F2EA" strokeWidth="3" strokeLinecap="round" />
    <line x1="220" y1="118" x2="268" y2="118" stroke="#8FD1B3" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

const SLIDES: SlideItem[] = [
  {
    badge: 'Catálogo & Estantes',
    title: 'Organize seu acervo com precisão',
    description:
      'Cadastre livros por ISBN, escaneie códigos de barras e localize cada exemplar por estante, prateleira e posição.',
    illustration: <CatalogIllustration />,
  },
  {
    badge: 'Empréstimos & Etiquetas',
    title: 'Controle empréstimos e etiquetas',
    description:
      'Acompanhe quem pegou cada livro, prazos de devolução, lembretes via WhatsApp e gere etiquetas prontas para impressão.',
    illustration: <LoansIllustration />,
  },
  {
    badge: 'PWA & Aparência',
    title: 'Modo claro, escuro e uso offline',
    description:
      'Trabalhe com rapidez no navegador ou no celular, com persistência local e sincronização quando conectado.',
    illustration: <OfflineThemeIllustration />,
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onStartRegister,
  onLoginExisting,
  onSkip,
}) => {
  const [step, setStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const pointerStartX = useRef<number | null>(null);
  const isDragging = useRef(false);

  if (!open) return null;

  const goPrev = () => setStep((s) => (s > 0 ? s - 1 : SLIDES.length - 1));
  const goNext = () => setStep((s) => (s < SLIDES.length - 1 ? s + 1 : 0));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerStartX.current = e.clientX;
    isDragging.current = true;
    setDragOffset(0);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignora caso o navegador não suporte captura
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current || pointerStartX.current === null) return;
    const dx = e.clientX - pointerStartX.current;
    setDragOffset(Math.max(-140, Math.min(140, dx)));
  };

  const finishDrag = () => {
    if (!isDragging.current) return;
    isDragging.current = false;
    if (dragOffset <= -48) {
      goNext();
    } else if (dragOffset >= 48) {
      goPrev();
    }
    setDragOffset(0);
    pointerStartX.current = null;
  };

  const current = SLIDES[step];

  return (
    <div
      className="fixed inset-0 z-[100] w-screen h-[100dvh] flex flex-col justify-between bg-[#FAF6F1] dark:bg-[#141715] text-[#1D221F] dark:text-[#F6F2EA] select-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      {/* Topo */}
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 pt-4 sm:pt-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}logo_app.png`}
            alt="Ex Libris"
            className="w-8 h-8 rounded-xl object-cover border border-[#D8CEBC] dark:border-[#2E3832] bg-[#24473A]"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#24473A]/10 dark:bg-[#8FD1B3]/15 px-3 py-1 text-xs font-semibold text-[#24473A] dark:text-[#9FD3B8]">
            <Sparkles className="h-3.5 w-3.5" />
            {current.badge}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSkip(dontShowAgain)}
          className="rounded-xl p-2 text-[#5A625C] dark:text-[#C7CFC9] hover:bg-[#EDE5D8] dark:hover:bg-[#252B28] cursor-pointer"
          aria-label="Fechar boas-vindas"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Área central em tela inteira com arraste horizontal */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        style={{
          transform: `translateX(${dragOffset}px)`,
          transition: isDragging.current ? 'none' : 'transform 220ms ease-out',
          touchAction: 'pan-y',
        }}
        className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 py-4 flex flex-col items-center justify-center text-center cursor-grab active:cursor-grabbing"
      >
        <div className="w-full max-w-xl rounded-3xl border border-[#E2D9C9] dark:border-[#2E3832] bg-white dark:bg-[#1C211E] p-5 sm:p-8 shadow-sm space-y-5">
          <div className="w-full flex items-center justify-center rounded-2xl bg-[#FAF6F1] dark:bg-[#141715] p-3">
            {current.illustration}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#767E78] dark:text-[#9AA49E]">
              Arraste para a esquerda ou direita · {step + 1}/{SLIDES.length}
            </p>
            <h2
              id="onboarding-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#1E3A2F] dark:text-[#F2EDE4]"
            >
              {current.title}
            </h2>
            <p className="text-sm sm:text-base text-[#4B534E] dark:text-[#C7CFC9] leading-relaxed">
              {current.description}
            </p>
          </div>
        </div>
      </div>

      {/* Rodapé de navegação e ações */}
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 pb-5 sm:pb-7 space-y-4 shrink-0">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={goPrev}
            className="inline-flex items-center gap-1 rounded-xl border border-[#D8CEBC] dark:border-[#2E3832] bg-white dark:bg-[#1C211E] px-3.5 py-2 text-xs font-semibold hover:bg-[#F5EFE6] dark:hover:bg-[#252B28] cursor-pointer"
            aria-label="Tela anterior"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>

          <div className="flex items-center gap-2">
            {SLIDES.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Ir para tela ${idx + 1}`}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  idx === step
                    ? 'w-7 bg-[#24473A] dark:bg-[#8FD1B3]'
                    : 'w-2.5 bg-[#CFC4B0] dark:bg-[#3A433D]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-1 rounded-xl border border-[#D8CEBC] dark:border-[#2E3832] bg-white dark:bg-[#1C211E] px-3.5 py-2 text-xs font-semibold hover:bg-[#F5EFE6] dark:hover:bg-[#252B28] cursor-pointer"
            aria-label="Próxima tela"
          >
            Próxima
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl mx-auto w-full">
          <button
            type="button"
            onClick={onStartRegister}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#24473A] hover:bg-[#1C382E] px-4 py-3 text-xs sm:text-sm font-semibold text-white cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Criar conta
          </button>
          <button
            type="button"
            onClick={onLoginExisting}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8CEBC] dark:border-[#2E3832] bg-white dark:bg-[#1C211E] hover:bg-[#F5EFE6] dark:hover:bg-[#252B28] px-4 py-3 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            Entrar
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DCCB] dark:border-[#2E3832] text-xs max-w-xl mx-auto w-full">
          <label className="inline-flex items-center gap-2 text-[#5A625C] dark:text-[#C7CFC9] cursor-pointer">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="rounded border-[#CFC4B0] accent-[#24473A]"
            />
            Não mostrar novamente
          </label>
          <button
            type="button"
            onClick={() => onSkip(dontShowAgain)}
            className="inline-flex items-center gap-1.5 font-semibold text-[#4B534E] dark:text-[#C7CFC9] hover:text-[#1D221F] dark:hover:text-white cursor-pointer"
          >
            <EyeOff className="h-3.5 w-3.5" />
            Continuar como visitante
          </button>
        </div>
      </div>
    </div>
  );
};
