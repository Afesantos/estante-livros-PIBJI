import React, { useEffect, useState } from 'react';
import { X, Mail, User, Phone, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../types/cloud';

interface GoogleMinimalAuthModalProps {
  open: boolean;
  initialUser?: UserProfile | null;
  onClose: () => void;
  onSaveMinimalProfile: (data: { name: string; email: string; phone: string }) => void;
  onSignOut?: () => void;
}

/**
 * Cadastro/login via conta Google capturando apenas Nome, E-mail e Telefone.
 */
export const GoogleMinimalAuthModal: React.FC<GoogleMinimalAuthModalProps> = ({
  open,
  initialUser,
  onClose,
  onSaveMinimalProfile,
  onSignOut,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initialUser?.name || '');
    setEmail(initialUser?.email || '');
    setPhone(initialUser?.phone || '');
    setError(null);
  }, [open, initialUser]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !phone.trim()) {
      setError('Preencha nome, e-mail e telefone para continuar.');
      return;
    }
    onSaveMinimalProfile({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 no-print">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#E2D9C9] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#FBF7F0] border-b border-[#E2D9C9] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1D221F]">
              Entrar com Google
            </h2>
            <p className="text-xs text-[#616963]">
              Apenas nome, e-mail e telefone são registrados.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#4B534E] mb-1">Nome</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#767E78] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome completo"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E0E0E0] text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B534E] mb-1">E-mail</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#767E78] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@gmail.com"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E0E0E0] text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B534E] mb-1">Telefone</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#767E78] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(11) 99999-9999"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E0E0E0] text-sm focus:outline-none focus:ring-2 focus:ring-[#24473A]/20"
              />
            </div>
          </div>

          {error && <p className="text-xs text-[#8E2A23] font-medium">{error}</p>}

          <div className="flex items-center gap-1.5 text-[11px] text-[#616963] bg-[#FAFAFA] border border-[#EAEAEA] rounded-xl p-3">
            <ShieldCheck className="w-4 h-4 text-[#24473A] shrink-0" />
            <span>Visitantes sem login podem apenas visualizar estantes compartilhadas.</span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {initialUser && onSignOut ? (
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="px-3.5 py-2 rounded-xl border border-[#E0E0E0] text-xs font-medium text-[#8E2A23] hover:bg-[#FDF2F2] cursor-pointer"
              >
                Sair (Visitante)
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl border border-[#E0E0E0] text-xs font-medium text-[#4B534E] hover:bg-[#FAFAFA] cursor-pointer"
              >
                Continuar como visitante
              </button>
            )}

            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold cursor-pointer"
            >
              Confirmar conta Google
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
