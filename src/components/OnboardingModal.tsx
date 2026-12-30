import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface OnboardingModalProps {
  open: boolean;
  onStartRegister: () => void;
  onLoginExisting: () => void;
  onSkip: (dontShowAgain?: boolean) => void;
}

interface OnboardingSlide {
  title: string;
  description: string;
  badge: string;
}

const SLIDES: OnboardingSlide[] = [
  {
    title: 'Sua biblioteca pessoal na palma da mão',
    description:
      'Organize o seu acervo de livros, acompanhe as suas leituras, controle empréstimos e organize as suas estantes de forma simples e agradável.',
    badge: 'Acervo',
  },
  {
    title: 'Escaneie o ISBN e localize em segundos',
    description:
      'Use a câmara ou o leitor USB para catalogar novos exemplares, imprimir etiquetas e saber exatamente em qual estante e nível cada obra está.',
    badge: 'ISBN',
  },
  {
    title: 'Partilhe estantes com a sua comunidade',
    description:
      'Defina proprietários por estante, sincronize na nuvem e permita que visitantes consultem os acervos marcados como partilhados.',
    badge: 'Partilha',
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onStartRegister,
  onLoginExisting,
  onSkip,
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  if (!open) return null;

  const currentSlide = SLIDES[slideIndex] || SLIDES[0];
  const logoSrc = `${(import.meta.env.BASE_URL || '/estante-livros-PIBJI/').replace(/\/?$/, '/')}logo_app.png`;

  const handlePrimaryAction = () => {
    if (slideIndex < SLIDES.length - 1) {
      setSlideIndex((prev) => prev + 1);
      return;
    }
    onStartRegister();
  };

  return (
    <div
      className="fixed inset-0 z-[98] flex items-center justify-center bg-[#FAF7F2] sm:bg-[#1D221F]/60 sm:backdrop-blur-[2px] p-0 sm:p-4 no-print overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="relative w-full min-h-screen sm:min-h-0 sm:max-w-[430px] sm:rounded-[28px] sm:border sm:border-[#E2D9C9] sm:shadow-2xl bg-[#FAF7F2] flex flex-col justify-between px-6 py-6 sm:px-7 sm:py-7 overflow-hidden">
        {/* Topo: Pular */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => onSkip(dontShowAgain)}
            className="text-sm font-medium text-[#4B534E] hover:text-[#142B28] px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            Pular
          </button>
        </div>

        {/* Marca + Ilustração central */}
        <div className="flex flex-col items-center text-center my-2 space-y-5">
          <div className="flex flex-col items-center gap-1.5">
            <img
              src={logoSrc}
              alt="Logo Ex Libris"
              className="w-14 h-14 rounded-2xl object-cover border border-[#E2D9C9] bg-[#24473A] shadow-xs"
            />
            <h1 className="font-display text-2xl font-bold text-[#142B28] tracking-tight">
              Ex Libris
            </h1>
            <p className="text-xs text-[#6B726C]">Seu acervo pessoal</p>
          </div>

          <div className="w-full max-w-[300px] rounded-3xl bg-[#F5EFE6]/80 border border-[#EAE1D3] p-4">
            <svg
              viewBox="0 0 300 180"
              className="w-full h-auto"
              role="img"
              aria-label="Ilustração de leitura numa estante acolhedora"
            >
              <ellipse cx="150" cy="162" rx="122" ry="12" fill="#ECE2D4" />
              <rect x="92" y="22" width="108" height="122" rx="6" fill="#E9DEC9" stroke="#CBB79B" strokeWidth="1.5" />
              <line x1="92" y1="54" x2="200" y2="54" stroke="#CBB79B" strokeWidth="2.5" />
              <line x1="92" y1="88" x2="200" y2="88" stroke="#CBB79B" strokeWidth="2.5" />
              <line x1="92" y1="120" x2="200" y2="120" stroke="#CBB79B" strokeWidth="2.5" />
              <rect x="102" y="30" width="11" height="22" rx="2" fill="#C05A2C" />
              <rect x="115" y="33" width="10" height="19" rx="2" fill="#3B6E5C" />
              <rect x="127" y="28" width="13" height="24" rx="2" fill="#D4A373" />
              <rect x="155" y="32" width="12" height="20" rx="2" fill="#6D4C3D" />
              <rect x="170" y="29" width="14" height="23" rx="2" fill="#8FA99B" />
              <rect x="104" y="64" width="14" height="22" rx="2" fill="#7D9B8A" />
              <rect x="120" y="67" width="11" height="19" rx="2" fill="#C97A57" />
              <rect x="150" y="63" width="15" height="23" rx="2" fill="#B68B65" />
              <line x1="72" y1="68" x2="72" y2="144" stroke="#9B866B" strokeWidth="3" />
              <path d="M54 70 L90 70 L82 48 L62 48 Z" fill="#E5C89B" />
              <path d="M36 116 Q36 96 58 96 L84 96 Q102 96 102 116 L102 144 L36 144 Z" fill="#DFBE99" />
              <rect x="34" y="138" width="72" height="10" rx="4" fill="#C7A178" />
              <path d="M22 146 L34 146 L37 160 L19 160 Z" fill="#C05A2C" />
              <path d="M28 146 Q18 126 24 114 Q32 128 28 146 Z" fill="#5F8D77" />
              <path d="M28 146 Q38 124 38 110 Q24 124 28 146 Z" fill="#46735E" />
              <path d="M168 104 Q168 86 192 86 L236 86 Q254 86 254 104 L254 144 L168 144 Z" fill="#7EA695" />
              <circle cx="204" cy="76" r="12" fill="#E9B89B" />
              <path d="M192 74 Q203 58 218 72 Q212 75 192 74 Z" fill="#3D2B24" />
              <path d="M185 114 Q204 92 224 114 L228 144 L182 144 Z" fill="#C6653A" />
              <path d="M126 154 Q138 148 150 154 Q162 148 174 154 L174 161 Q162 156 150 161 Q138 156 126 161 Z" fill="#FFFDF9" stroke="#CBB79B" strokeWidth="1.2" />
              <rect x="212" y="28" width="58" height="22" rx="10" fill="#FFFDF9" stroke="#E2D9C9" />
              <line x1="222" y1="36" x2="258" y2="36" stroke="#C05A2C" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="222" y1="43" x2="246" y2="43" stroke="#CBB79B" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>

          <div className="space-y-2.5 max-w-[330px]">
            <h2
              id="onboarding-title"
              className="text-[24px] leading-snug font-bold text-[#111512] tracking-tight"
            >
              {currentSlide.title}
            </h2>
            <p className="text-sm text-[#4B534E] leading-relaxed">
              {currentSlide.description}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 pt-1" role="tablist" aria-label="Etapas de apresentação">
            {SLIDES.map((s, idx) => (
              <button
                key={s.badge}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Etapa ${idx + 1}: ${s.badge}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === slideIndex
                    ? 'w-6 bg-[#C05A2C]'
                    : 'w-2 bg-[#DED5C7] hover:bg-[#C9BCAE]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Rodapé: Não mostrar novamente + CTA principal + Entrar */}
        <div className="space-y-3.5 pt-3">
          <label className="flex items-center justify-center gap-2 text-xs text-[#4B534E] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="h-4 w-4 rounded border-[#D8CEBC] accent-[#C05A2C]"
            />
            <span>Não mostrar essa tela novamente</span>
          </label>

          <button
            type="button"
            onClick={handlePrimaryAction}
            className="w-full py-3.5 px-5 rounded-full bg-[#C05A2C] hover:bg-[#A64A21] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <span>{slideIndex < SLIDES.length - 1 ? 'Próximo' : 'Começar agora'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="text-center text-sm text-[#4B534E]">
            <span>Já tenho uma conta · </span>
            <button
              type="button"
              onClick={onLoginExisting}
              className="font-semibold text-[#C05A2C] hover:underline cursor-pointer"
            >
              Entrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
