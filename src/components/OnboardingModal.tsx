import React, { useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Sparkles, UserPlus, LogIn, EyeOff, X } from 'lucide-react';

export interface OnboardingModalProps {
  open: boolean;
  onStartRegister: () => void;
  onLoginExisting: () => void;
  onSkip: (dontShowAgain: boolean) => void;
}

const SLIDES = [
  {
    title: 'Organize seu acervo com precisão',
    description:
      'Cadastre livros por ISBN, escaneie códigos de barras e localize cada exemplar por estante, prateleira e posição.',
    badge: 'Catálogo & Estantes',
  },
  {
    title: 'Controle empréstimos e etiquetas',
    description:
      'Acompanhe quem pegou cada livro, prazos de devolução, lembretes via WhatsApp e gere etiquetas prontas para impressão.',
    badge: 'Empréstimos & Etiquetas',
  },
  {
    title: 'Modo claro, escuro e uso offline',
    description:
      'Trabalhe com rapidez no navegador ou no celular, com persistência local e sincronização quando conectado.',
    badge: 'PWA & Aparência',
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
    setDragOffset(Math.max(-120, Math.min(120, dx)));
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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-lg rounded-3xl border border-[#D8CEBC] bg-[#FAF6F1] p-5 sm:p-6 text-[#1D221F] shadow-2xl space-y-5 select-none">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#24473A]/10 px-3 py-1 text-xs font-semibold text-[#24473A]">
            <Sparkles className="h-3.5 w-3.5" />
            {current.badge}
          </span>
          <button
            type="button"
            onClick={() => onSkip(dontShowAgain)}
            className="rounded-xl p-1.5 text-[#5A625C] hover:bg-[#EDE5D8] cursor-pointer"
            aria-label="Fechar boas-vindas"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Área arrastável horizontalmente (esquerda / direita) */}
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
          className="rounded-2xl border border-[#E2D9C9] bg-white p-5 space-y-2.5 cursor-grab active:cursor-grabbing"
        >
          <div className="flex items-center gap-2 text-[#B85C38]">
            <BookOpen className="h-5 w-5" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#767E78]">
              Arraste para o lado · {step + 1}/{SLIDES.length}
            </span>
          </div>
          <h2 id="onboarding-title" className="font-display text-xl sm:text-2xl font-semibold text-[#1E3A2F]">
            {current.title}
          </h2>
          <p className="text-sm text-[#4B534E] leading-relaxed">
            {current.description}
          </p>
        </div>

        {/* Indicadores e setas */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={goPrev}
            className="inline-flex items-center gap-1 rounded-xl border border-[#D8CEBC] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D221F] hover:bg-[#F5EFE6] cursor-pointer"
            aria-label="Tela anterior"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>

          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Ir para tela ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === step ? 'w-6 bg-[#24473A]' : 'w-2 bg-[#CFC4B0]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-1 rounded-xl border border-[#D8CEBC] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D221F] hover:bg-[#F5EFE6] cursor-pointer"
            aria-label="Próxima tela"
          >
            Próxima
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Ações */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onStartRegister}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#24473A] hover:bg-[#1C382E] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Criar conta
          </button>
          <button
            type="button"
            onClick={onLoginExisting}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F5EFE6] px-4 py-2.5 text-xs font-semibold text-[#1D221F] cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            Entrar
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5DCCB] text-xs">
          <label className="inline-flex items-center gap-2 text-[#5A625C] cursor-pointer">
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
            className="inline-flex items-center gap-1.5 font-semibold text-[#4B534E] hover:text-[#1D221F] cursor-pointer"
          >
            <EyeOff className="h-3.5 w-3.5" />
            Continuar como visitante
          </button>
        </div>
      </div>
    </div>
  );
};
