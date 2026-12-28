import React, { useMemo, useState } from 'react';
import {
  ArrowDownAZ,
  UserCheck,
  Trash2,
  Pencil,
  Plus,
  Printer,
  Lock,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord } from '../types';
import { getActiveLoan } from '../utils/location';

export interface ShelfOwnerMeta {
  uid: string;
  name: string;
  email?: string;
}

interface BookshelfMapViewProps {
  shelves: Bookshelf[];
  books: Book[];
  loans: LoanRecord[];
  highlightedBookId: string | null;
  onClearHighlight: () => void;
  onSelectBook: (book: Book) => void;
  onSaveShelf: (
    shelfData: Omit<Bookshelf, 'id'>,
    existingId?: string,
    ownerOverride?: ShelfOwnerMeta
  ) => void;
  onDeleteShelf: (shelfId: string) => void;
  onReorganizeShelf: (shelfId: string, mode: 'titulo' | 'autor') => void;
  onPrintShelfLabels: (shelfId: string) => void;
  canCreateShelf?: boolean;
  canManageShelf?: (shelfId: string) => boolean;
  isAdmin?: boolean;
  currentUserId?: string;
  currentUserName?: string;
  currentUserEmail?: string;
  shelfOwners?: Record<string, string>;
  ownerProfiles?: Record<string, ShelfOwnerMeta>;
  availableOwners?: ShelfOwnerMeta[];
}

export const BookshelfMapView: React.FC<BookshelfMapViewProps> = ({
  shelves,
  books,
  loans,
  highlightedBookId,
  onClearHighlight,
  onSelectBook,
  onSaveShelf,
  onDeleteShelf,
  onReorganizeShelf,
  onPrintShelfLabels,
  canCreateShelf = false,
  canManageShelf,
  isAdmin = false,
  currentUserId = '',
  currentUserName = 'Usuário',
  currentUserEmail = '',
  shelfOwners = {},
  ownerProfiles = {},
  availableOwners = [],
}) => {
  const [selectedShelfId, setSelectedShelfId] = useState<string | null>(
    shelves[0]?.id ?? null
  );
  const [shelfModalOpen, setShelfModalOpen] = useState(false);
  const [editingShelf, setEditingShelf] = useState<Bookshelf | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [room, setRoom] = useState('');
  const [levels, setLevels] = useState(3);
  const [description, setDescription] = useState('');
  const [ownerUid, setOwnerUid] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');

  const activeShelf = useMemo(
    () => shelves.find((s) => s.id === selectedShelfId) ?? shelves[0] ?? null,
    [shelves, selectedShelfId]
  );

  const canManageActive = Boolean(
    activeShelf && canManageShelf && canManageShelf(activeShelf.id)
  );

  const shelfBooks = useMemo(() => {
    if (!activeShelf) return [];
    return books.filter((b) => b.shelfId === activeShelf.id);
  }, [books, activeShelf]);

  const openCreateModal = () => {
    if (!canCreateShelf) return;
    setEditingShelf(null);
    setCode(`E${shelves.length + 1}`);
    setName('');
    setRoom('Sala de Estar');
    setLevels(3);
    setDescription('');
    setOwnerUid(currentUserId);
    setOwnerName(currentUserName);
    setOwnerEmail(currentUserEmail);
    setShelfModalOpen(true);
  };

  const openEditModal = (shelf: Bookshelf) => {
    if (!canManageShelf?.(shelf.id) && !canCreateShelf) return;
    const existingOwnerUid = shelfOwners[shelf.id] || currentUserId;
    const meta = ownerProfiles[existingOwnerUid];
    setEditingShelf(shelf);
    setCode(shelf.code);
    setName(shelf.name);
    setRoom(shelf.room || '');
    setLevels(shelf.levels || 3);
    setDescription(shelf.description || '');
    setOwnerUid(existingOwnerUid);
    setOwnerName(meta?.name || (existingOwnerUid === currentUserId ? currentUserName : existingOwnerUid));
    setOwnerEmail(meta?.email || '');
    setShelfModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingShelf) {
      if (canManageShelf && !canManageShelf(editingShelf.id)) return;
    } else if (!canCreateShelf) {
      return;
    }
    if (!name.trim()) return;
    const selectedOwner = availableOwners.find((u) => u.uid === ownerUid);
    const ownerOverride: ShelfOwnerMeta | undefined =
      isAdmin && selectedOwner ? selectedOwner : undefined;
    onSaveShelf(
      {
        code: code.trim() || `E${shelves.length + 1}`,
        name: name.trim(),
        room: room.trim() || undefined,
        levels: Math.max(1, Math.min(10, levels || 3)),
        description: description.trim() || undefined,
      },
      editingShelf?.id,
      ownerOverride
    );
    setShelfModalOpen(false);
  };

  const disabledBtnClass =
    'opacity-40 cursor-not-allowed pointer-events-none select-none';

  return (
    <div className="space-y-5">
      {/* Seletor de estantes */}
      {shelves.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {shelves.map((shelf) => {
            const active = activeShelf?.id === shelf.id;
            return (
              <button
                key={shelf.id}
                type="button"
                onClick={() => {
                  setSelectedShelfId(shelf.id);
                  onClearHighlight();
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#24473A] text-white border-[#24473A]'
                    : 'bg-[#FFFDF9] text-[#1D221F] border-[#E2D9C9] hover:bg-[#F6F2EA]'
                }`}
              >
                {shelf.code} · {shelf.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Cabeçalho da estante (espelhando image_26a73a.png) */}
      {activeShelf ? (
        <div className="rounded-2xl border border-[#E2D9C9] bg-[#FFFDF9] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#24473A] text-white font-display text-lg font-semibold flex items-center justify-center shrink-0">
              {activeShelf.code?.slice(0, 1) || 'E'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-semibold text-[#1D221F] truncate">
                  {activeShelf.name}
                </h2>
                {activeShelf.room && (
                  <span className="px-2 py-0.5 rounded-md bg-[#EFE9DE] text-[#4B534E] text-[11px] font-medium">
                    {activeShelf.room}
                  </span>
                )}
                <span className="text-xs text-[#767E78]">
                  {shelfBooks.length} {shelfBooks.length === 1 ? 'livro' : 'livros'} ·{' '}
                  {activeShelf.levels} {activeShelf.levels === 1 ? 'prateleira' : 'prateleiras'}
                </span>
                {!canManageActive && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F7EFE0] text-[#7D5211] text-[10px] font-semibold">
                    <Lock className="w-3 h-3" />
                    Somente leitura
                  </span>
                )}
              </div>
              {activeShelf.description && (
                <p className="text-xs text-[#767E78] truncate mt-0.5">
                  {activeShelf.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onReorganizeShelf(activeShelf.id, 'titulo')}
              title="Ordenar estante por título (A-Z)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-xs font-medium text-[#1D221F] cursor-pointer"
            >
              <ArrowDownAZ className="w-3.5 h-3.5" />
              A–Z
            </button>

            <button
              type="button"
              onClick={() => onReorganizeShelf(activeShelf.id, 'autor')}
              title="Ordenar estante por autor"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-xs font-medium text-[#1D221F] cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Autor
            </button>

            {canManageActive && (
              <>
                <button
                  type="button"
                  onClick={() => onDeleteShelf(activeShelf.id)}
                  title="Excluir estante"
                  aria-label="Excluir estante"
                  className="p-2 rounded-xl border border-[#E5B8B4] bg-white hover:bg-[#FDF5F4] text-[#9A2E26] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(activeShelf)}
                  title="Editar estante"
                  aria-label="Editar estante"
                  className="p-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#4B534E] cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </>
            )}

            {canCreateShelf && (
              <>
                <button
                  type="button"
                  onClick={openCreateModal}
                  title="Criar nova estante"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nova estante
                </button>

                <button
                  type="button"
                  onClick={openCreateModal}
                  title="Adicionar estante"
                  aria-label="Adicionar estante"
                  className="p-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-[#24473A] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </>
            )}

            {canManageActive && (
              <button
                type="button"
                onClick={() =>
                  onSaveShelf(
                    {
                      code: activeShelf.code,
                      name: activeShelf.name,
                      room: activeShelf.room,
                      levels: Math.min(10, (activeShelf.levels || 1) + 1),
                      description: activeShelf.description,
                    },
                    activeShelf.id
                  )
                }
                title="Adicionar prateleira a esta estante"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-xs font-medium text-[#24473A] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Prateleira
              </button>
            )}

            <button
              type="button"
              onClick={() => onPrintShelfLabels(activeShelf.id)}
              title="Imprimir etiquetas desta estante"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D8CEBC] bg-white hover:bg-[#F6F2EA] text-xs font-medium text-[#4B534E] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Etiquetas
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E2D9C9] bg-[#FFFDF9] p-6 text-center space-y-3">
          <p className="text-sm text-[#4B534E]">
            {canCreateShelf
              ? 'Nenhuma estante cadastrada ainda.'
              : 'Nenhuma estante compartilhada disponível para visualização anônima.'}
          </p>
          {canCreateShelf && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nova estante
            </button>
          )}
        </div>
      )}

      {/* Prateleiras e livros */}
      {activeShelf && (
        <div className="space-y-4">
          {Array.from({ length: activeShelf.levels || 1 }, (_, i) => i + 1).map((lvl) => {
            const levelBooks = shelfBooks
              .filter((b) => b.shelfLevel === lvl)
              .sort((a, b) => a.position - b.position);
            return (
              <div
                key={lvl}
                className="rounded-2xl border border-[#E2D9C9] bg-[#FBF7F0] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#616963]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#1D221F]">
                      Prateleira {lvl}
                    </span>
                    <span className="text-[11px] text-[#767E78]">
                      · Estante {activeShelf.code}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{levelBooks.length} livro(s)</span>
                    {canManageActive && (activeShelf.levels || 1) > 1 && lvl === (activeShelf.levels || 1) && levelBooks.length === 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onSaveShelf(
                            {
                              code: activeShelf.code,
                              name: activeShelf.name,
                              room: activeShelf.room,
                              levels: Math.max(1, (activeShelf.levels || 1) - 1),
                              description: activeShelf.description,
                            },
                            activeShelf.id
                          )
                        }
                        className="px-2 py-0.5 rounded-md border border-[#E5B8B4] bg-white hover:bg-[#FDF5F4] text-[#9A2E26] text-[11px] font-medium cursor-pointer"
                        title="Remover esta prateleira vazia"
                      >
                        Remover prateleira
                      </button>
                    )}
                  </div>
                </div>
                {levelBooks.length === 0 ? (
                  <div className="pt-2 pb-1">
                    <p className="text-xs text-[#767E78]">Vazia</p>
                    <div className="mt-2 h-2.5 rounded-full bg-gradient-to-b from-[#DFD3BE] to-[#C8B89E] shadow-inner" />
                  </div>
                ) : (
                  <div>
                    <div className="flex flex-wrap items-end gap-2 sm:gap-2.5 min-h-[156px] px-2 pt-3 pb-0">
                      {levelBooks.map((book, idx) => {
                        const activeLoan = getActiveLoan(book.id, loans);
                        const isHighlighted = highlightedBookId === book.id;
                        const spinePalette = [
                          'bg-[#24473A] text-[#FAF6EE] border-[#1B362C]',
                          'bg-[#6D3B32] text-[#FAF6EE] border-[#522B24]',
                          'bg-[#2E4057] text-[#FAF6EE] border-[#1F2D3D]',
                          'bg-[#7D5211] text-[#FAF6EE] border-[#5E3D0B]',
                          'bg-[#4A5240] text-[#FAF6EE] border-[#353B2E]',
                          'bg-[#5B4352] text-[#FAF6EE] border-[#42303B]',
                        ];
                        const paletteClass =
                          spinePalette[(book.title.length + idx) % spinePalette.length];
                        const bookWithCover = book as Book & {
                          coverUrl?: string;
                          spineColor?: string;
                        };

                        return (
                          <button
                            key={book.id}
                            type="button"
                            onClick={() => onSelectBook(book)}
                            title={`${book.title} — ${book.author}`}
                            className={`group relative flex flex-col justify-between items-center text-left transition-all duration-200 cursor-pointer hover:-translate-y-2 hover:shadow-lg ${
                              isHighlighted
                                ? 'ring-2 ring-[#B85C38] ring-offset-2 -translate-y-1.5 shadow-md'
                                : ''
                            } ${
                              bookWithCover.coverUrl
                                ? 'w-[96px] sm:w-[104px] h-[142px] rounded-r-md rounded-l-[3px] overflow-hidden border border-[#C8B89E] bg-white shadow-sm'
                                : `w-[42px] sm:w-[46px] h-[142px] rounded-t-[4px] rounded-b-[2px] border shadow-sm px-1 py-2 ${paletteClass}`
                            }`}
                          >
                            {bookWithCover.coverUrl ? (
                              <>
                                <img
                                  src={bookWithCover.coverUrl}
                                  alt={book.title}
                                  className="w-full h-full object-cover"
                                />
                                {/* Efeito de lombada na lateral esquerda da capa */}
                                <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/35 via-white/15 to-transparent" />
                                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-1.5">
                                  <p className="text-[10px] font-semibold text-white leading-tight line-clamp-2">
                                    {book.title}
                                  </p>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="w-full h-[2px] rounded-full bg-white/35 shrink-0" />
                                <div
                                  className="flex-1 flex flex-col items-center justify-center overflow-hidden my-1"
                                  style={{ writingMode: 'vertical-rl' }}
                                >
                                  <span className="text-[10px] font-semibold tracking-wide leading-tight line-clamp-1 rotate-180 max-h-[82px] overflow-hidden text-ellipsis">
                                    {book.title}
                                  </span>
                                  <span className="text-[9px] opacity-80 leading-tight line-clamp-1 rotate-180 mt-1 max-h-[70px] overflow-hidden text-ellipsis">
                                    {book.author}
                                  </span>
                                </div>
                                <div className="w-full h-[2px] rounded-full bg-white/35 shrink-0" />
                              </>
                            )}

                            {activeLoan && (
                              <span
                                className="absolute -top-2 -right-1.5 px-1.5 py-0.5 rounded-full bg-[#B85C38] text-white text-[9px] font-bold shadow-xs"
                                title="Emprestado"
                              >
                                EMP
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {/* Prancha da prateleira */}
                    <div className="h-3 rounded-b-lg rounded-t-[2px] bg-gradient-to-b from-[#DFD3BE] via-[#CBBBA0] to-[#B5A284] shadow-inner border-t border-[#EAE0CF]" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Criar / Editar Estante */}
      {shelfModalOpen && (editingShelf ? canManageActive : canCreateShelf) && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-[#1D221F]/60 p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4"
          >
            <h3 className="font-display text-lg font-semibold text-[#1D221F]">
              {editingShelf ? 'Editar estante' : 'Nova estante'}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4B534E] mb-1">
                  Código
                </label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D8CEBC] text-sm"
                  required
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[#4B534E] mb-1">
                  Nome
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D8CEBC] text-sm"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4B534E] mb-1">
                  Ambiente
                </label>
                <input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D8CEBC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B534E] mb-1">
                  Prateleiras
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={levels}
                  onChange={(e) => setLevels(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D8CEBC] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B534E] mb-1">
                Descrição
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D8CEBC] text-sm"
              />
            </div>
            <div className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1D221F]">
                  Proprietário da estante
                </span>
                {!isAdmin && (
                  <span className="text-[10px] text-[#767E78]">Vinculado ao criador</span>
                )}
              </div>
              {isAdmin ? (
                availableOwners.length === 0 ? (
                  <p className="text-xs text-[#767E78]">
                    Nenhum usuário comum cadastrado ainda. Cadastre um usuário para atribuir a estante.
                  </p>
                ) : (
                  <div>
                    <label className="block text-[11px] text-[#4B534E] mb-1">
                      Selecionar usuário cadastrado
                    </label>
                    <select
                      value={availableOwners.some((u) => u.uid === ownerUid) ? ownerUid : ''}
                      onChange={(e) => {
                        const selected = availableOwners.find((u) => u.uid === e.target.value);
                        if (selected) {
                          setOwnerUid(selected.uid);
                          setOwnerName(selected.name);
                          setOwnerEmail(selected.email || '');
                        } else {
                          setOwnerUid('');
                          setOwnerName('');
                          setOwnerEmail('');
                        }
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-[#D8CEBC] bg-white text-xs text-[#1D221F] focus:outline-none focus:ring-2 focus:ring-[#24473A]/25"
                    >
                      <option value="">Selecione um proprietário...</option>
                      {availableOwners.map((user) => (
                        <option key={user.uid} value={user.uid}>
                          {user.name}
                          {user.email ? ` (${user.email})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              ) : (
                <p className="text-xs text-[#4B534E]">
                  <strong className="text-[#1D221F]">{ownerName || currentUserName}</strong>
                  {ownerEmail || currentUserEmail ? ` (${ownerEmail || currentUserEmail})` : ''}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShelfModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#D8CEBC] text-xs font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#24473A] text-white text-xs font-semibold cursor-pointer"
              >
                Salvar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
