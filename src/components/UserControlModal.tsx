import React, { useState } from 'react';
import { X, UserCheck, UserPlus, Trash2, Users } from 'lucide-react';
import { UserProfile } from '../types';

interface UserControlModalProps {
  users: UserProfile[];
  currentUserId: string;
  onSelectUser: (userId: string) => void;
  onAddUser: (user: Omit<UserProfile, 'id'>) => void;
  onDeleteUser: (userId: string) => void;
  onClose: () => void;
}

export const UserControlModal: React.FC<UserControlModalProps> = ({
  users,
  currentUserId,
  onSelectUser,
  onAddUser,
  onDeleteUser,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddUser({
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
    });
    setName('');
    setEmail('');
    setPhone('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Controle de Usuários</h3>
              <p className="text-xs text-slate-500">
                Alterne ou cadastre usuários da estante
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Lista de usuários */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
              Usuários Cadastrados
            </h4>
            {users.map((u) => {
              const isActive = u.id === currentUserId;
              return (
                <div
                  key={u.id}
                  className={`flex items-center justify-between rounded-xl border p-3 transition ${
                    isActive
                      ? 'border-indigo-500 bg-indigo-50/70'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectUser(u.id)}
                    className="flex flex-1 items-center gap-2.5 text-left"
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                        isActive
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {u.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{u.name}</p>
                      {(u.email || u.phone) && (
                        <p className="text-xs text-slate-500">
                          {[u.email, u.phone].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                        <UserCheck className="h-3 w-3" />
                        Ativo
                      </span>
                    ) : (
                      users.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteUser(u.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Remover usuário"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Novo usuário */}
          <form
            onSubmit={handleAdd}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase">
              <UserPlus className="h-4 w-4 text-indigo-600" />
              Adicionar Novo Usuário
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome completo *"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-mail (opcional)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Telefone (opcional)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Cadastrar Usuário
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
