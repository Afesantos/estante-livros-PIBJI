import React from 'react';
import { Globe, Lock, LogIn, Eye } from 'lucide-react';
import { SharedShelvesSummary, UserProfile } from '../types/cloud';

interface SharedShelvesBannerProps {
  summary: SharedShelvesSummary;
  currentUser: UserProfile | null;
  selectedShelfId?: string | null;
  onSelectShelf?: (shelfId: string) => void;
  onOpenAuth: () => void;
}

export const SharedShelvesBanner: React.FC<SharedShelvesBannerProps> = ({
  summary,
  currentUser,
  selectedShelfId,
  onSelectShelf,
  onOpenAuth,
}) => {
  const isAnonymous = !currentUser || currentUser.isAnonymous;

  return (
    <section className="rounded-2xl border border-[#E2D9C9] bg-[#FBF7F0] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#24473A] text-white flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#1D221F]">
              Estantes compartilhadas ({summary.total})
            </h2>
            <p className="text-xs text-[#616963]">
              {!isAnonymous
                ? 'Conectado: você pode gerenciar suas próprias estantes e visualizar as compartilhadas.'
                : 'Modo anônimo (somente leitura): visualize apenas estantes compartilhadas. Não é possível realizar cadastros.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#24473A] hover:bg-[#1B362C] text-white transition-colors cursor-pointer"
        >
          {currentUser && !currentUser.isAnonymous ? (
            <>
              {currentUser.photoUrl ? (
                <img
                  src={currentUser.photoUrl}
                  alt={currentUser.name}
                  className="w-5 h-5 rounded-full object-cover border border-white/40"
                />
              ) : null}
              <span>{currentUser.name}</span>
            </>
          ) : currentUser?.isAnonymous ? (
            <>
              <Eye className="w-3.5 h-3.5" />
              <span>Anônimo · Entrar</span>
            </>
          ) : (
            <>
              <LogIn className="w-3.5 h-3.5" />
              <span>Entrar / Cadastrar</span>
            </>
          )}
        </button>
      </div>

      {summary.total === 0 ? (
        <p className="text-xs text-[#767E78]">Nenhuma estante compartilhada no momento.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {summary.shelves.map((shelf) => {
            const isOwner = Boolean(
              currentUser && !currentUser.isAnonymous && currentUser.uid === shelf.ownerId
            );
            const active = selectedShelfId === shelf.id;
            return (
              <button
                key={shelf.id}
                type="button"
                onClick={() => onSelectShelf?.(shelf.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#24473A] text-white border-[#24473A]'
                    : 'bg-white text-[#1D221F] border-[#DCD3C2] hover:bg-[#F3EFE6]'
                }`}
              >
                <span>{shelf.name}</span>
                {!isOwner && <Lock className="w-3 h-3 opacity-70" aria-label="Somente leitura" />}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
