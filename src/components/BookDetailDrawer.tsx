import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  MapPin,
  ArrowUpRight,
  Pencil,
  Trash2,
  Tag,
  HandHeart,
  RotateCcw,
  Star,
  AlertCircle,
  Clock,
  CheckCircle2,
  BookOpen,
  Camera,
  Upload,
  Link2,
  Flag,
  Search,
  Loader2,
  ExternalLink,
  ImageOff,
  Check,
} from 'lucide-react';
import { Book, Bookshelf, LoanRecord, ReadStatus } from '../types';
import {
  formatDateBR,
  formatIsbn,
  getActiveLoan,
  getAuthorCutter,
  getLocationCode,
  getOverdueDays,
  getReadStatusMeta,
  getShelfDisplayName,
  isLoanOverdue,
} from '../utils/location';
import { compressCoverImage } from '../utils/image';
import { IsbnLookupResult, searchBooksByQuery } from '../services/isbnLookup';
import { BookCover } from './BookCover';
import { BarcodeDisplay } from './BarcodeDisplay';
import { QrCodeDisplay } from './QrCodeDisplay';

const ISSUE_OPTIONS = [
  'Nome dos autores',
  'Foto da capa',
  'Editora',
  'Título',
  'ISBN trouxe o livro errado',
] as const;

interface BookDetailDrawerProps {
  book: Book | null;
  onClose: () => void;
  shelves: Bookshelf[];
  loans: LoanRecord[];
  onEdit: (book: Book) => void;
  onUpdateBook: (bookId: string, patch: Partial<Book>, toastMessage?: string) => void;
  onDelete: (book: Book) => void;
  onChangeReadStatus: (bookId: string, status: ReadStatus) => void;
  onLocateOnShelf: (book: Book) => void;
  onOpenLend: (book: Book) => void;
  onReturnLoan: (loanId: string) => void;
  onGenerateLabel: (bookId: string) => void;
}

export const BookDetailDrawer: React.FC<BookDetailDrawerProps> = ({
  book,
  onClose,
  shelves,
  loans,
  onEdit,
  onUpdateBook,
  onDelete,
  onChangeReadStatus,
  onLocateOnShelf,
  onOpenLend,
  onReturnLoan,
  onGenerateLabel,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Troca de capa
  const [coverMenuOpen, setCoverMenuOpen] = useState(false);
  const [coverUrlDraft, setCoverUrlDraft] = useState('');
  const [coverSaving, setCoverSaving] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Relatar / corrigir dados errados
  const [issuePanelOpen, setIssuePanelOpen] = useState(false);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [issueNote, setIssueNote] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchAttempted, setSearchAttempted] = useState(false);
  const [searchResults, setSearchResults] = useState<IsbnLookupResult[]>([]);

  useEffect(() => {
    setConfirmDelete(false);
    setCoverMenuOpen(false);
    setCoverError(null);
    setIssuePanelOpen(false);
    setSearchResults([]);
    setSearchAttempted(false);
    if (book) {
      setCoverUrlDraft(book.coverUrl && /^https?:\/\//i.test(book.coverUrl) ? book.coverUrl : '');
      setSelectedIssues(book.dataIssue?.fields || []);
      setIssueNote(book.dataIssue?.note || '');
      setSearchQuery([book.title, book.author].filter(Boolean).join(' ').trim());
    }
  }, [book?.id]);

  if (!book) return null;

  const activeLoan = getActiveLoan(book.id, loans);
  const overdue = activeLoan ? isLoanOverdue(activeLoan) : false;
  const overdueDays = activeLoan ? getOverdueDays(activeLoan) : 0;
  const bookLoans = loans
    .filter((l) => l.bookId === book.id)
    .sort((a, b) => b.loanDate.localeCompare(a.loanDate));
  const locCode = getLocationCode(book, shelves);
  const shelf = shelves.find((s) => s.id === book.shelfId);
  const statusMeta = getReadStatusMeta(book.readStatus);
  const qrPayload = JSON.stringify({
    app: 'ExLibris',
    loc: locCode,
    isbn: book.isbn,
    title: book.title,
  });

  const isPublicCoverUrl = Boolean(book.coverUrl && /^https?:\/\//i.test(book.coverUrl));
  const isLocalCoverImage = Boolean(book.coverUrl && book.coverUrl.startsWith('data:image/'));

  const handleCoverFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCoverSaving(true);
    setCoverError(null);
    try {
      const compressed = await compressCoverImage(file);
      onUpdateBook(book.id, { coverUrl: compressed }, 'Foto da capa atualizada!');
      setCoverMenuOpen(false);
    } catch (err) {
      setCoverError(err instanceof Error ? err.message : 'Erro ao processar a foto da capa.');
    } finally {
      setCoverSaving(false);
    }
  };

  const handleApplyCoverUrl = () => {
    const trimmed = coverUrlDraft.trim();
    if (!trimmed) {
      setCoverError('Cole uma URL válida começando com https://');
      return;
    }
    if (!/^https?:\/\//i.test(trimmed)) {
      setCoverError('A URL precisa começar com http:// ou https://');
      return;
    }
    setCoverError(null);
    onUpdateBook(book.id, { coverUrl: trimmed }, 'Foto da capa atualizada!');
    setCoverMenuOpen(false);
  };

  const handleRemoveCover = () => {
    onUpdateBook(book.id, { coverUrl: undefined }, 'Foto da capa removida.');
    setCoverUrlDraft('');
    setCoverMenuOpen(false);
  };

  const toggleIssueOption = (label: string) => {
    setSelectedIssues((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleSearchCorrectData = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setSearchAttempted(true);
    try {
      const found = await searchBooksByQuery(q);
      setSearchResults(found);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleApplyCandidate = (
    candidate: IsbnLookupResult,
    mode: 'tudo' | 'capa' | 'autor'
  ) => {
    if (mode === 'capa') {
      if (!candidate.coverUrl) return;
      onUpdateBook(
        book.id,
        { coverUrl: candidate.coverUrl, dataIssue: undefined },
        'Capa atualizada com os dados encontrados!'
      );
      setIssuePanelOpen(false);
      return;
    }
    if (mode === 'autor') {
      if (!candidate.author) return;
      onUpdateBook(
        book.id,
        { author: candidate.author, dataIssue: undefined },
        'Nome dos autores atualizado!'
      );
      setIssuePanelOpen(false);
      return;
    }
    const patch: Partial<Book> = {
      title: candidate.title || book.title,
      author: candidate.author || book.author,
      dataIssue: undefined,
    };
    if (candidate.subtitle) patch.subtitle = candidate.subtitle;
    if (candidate.publisher) patch.publisher = candidate.publisher;
    if (candidate.year) patch.year = candidate.year;
    if (candidate.pages) patch.pages = candidate.pages;
    if (candidate.genre && candidate.genre !== 'Geral') patch.genre = candidate.genre;
    if (candidate.coverUrl) patch.coverUrl = candidate.coverUrl;
    if (candidate.synopsis) patch.synopsis = candidate.synopsis;
    onUpdateBook(book.id, patch, `Dados atualizados via ${candidate.source}!`);
    setIssuePanelOpen(false);
  };

  const handleSaveIssueFlag = () => {
    if (selectedIssues.length === 0 && !issueNote.trim()) {
      onUpdateBook(book.id, { dataIssue: undefined }, 'Aviso removido do livro.');
      setIssuePanelOpen(false);
      return;
    }
    onUpdateBook(
      book.id,
      {
        dataIssue: {
          fields: selectedIssues,
          note: issueNote.trim() || undefined,
          reportedAt: new Date().toISOString(),
        },
      },
      'Aviso de dados errados salvo neste livro.'
    );
    setIssuePanelOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1D221F]/45 backdrop-blur-[1px] no-print">
      <div className="flex-1" onClick={onClose} />
      <aside className="relative w-full max-w-md bg-[#FFFDF9] border-l border-[#E2D9C9] shadow-2xl h-full flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-3.5 border-b border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#24473A]">
            <MapPin className="w-3.5 h-3.5" />
            <span>{locCode}</span>
            <span className="text-[#B9AC96]">·</span>
            <span className="text-[#767E78]">{getAuthorCutter(book.author)}</span>
          </div>
          <button
            onClick={() => {
              setConfirmDelete(false);
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
            aria-label="Fechar detalhes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden file inputs for cover replacement */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleCoverFileSelected}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleCoverFileSelected}
          className="hidden"
        />

        {/* Scroll content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
          {/* Existing reported data issue banner */}
          {book.dataIssue && (
            <div className="rounded-xl border border-[#E5C9A8] bg-[#F7EFE0] p-3 text-xs text-[#7D5211] space-y-2">
              <div className="flex items-start gap-2">
                <Flag className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B9832F]" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    Dados marcados para revisão
                    {book.dataIssue.fields.length > 0
                      ? `: ${book.dataIssue.fields.join(', ')}`
                      : ''}
                  </p>
                  {book.dataIssue.note && (
                    <p className="text-[11px] mt-0.5 opacity-90">{book.dataIssue.note}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 pl-5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIssues(book.dataIssue?.fields || []);
                    setIssueNote(book.dataIssue?.note || '');
                    setSearchQuery([book.title, book.author].filter(Boolean).join(' ').trim());
                    setIssuePanelOpen(true);
                  }}
                  className="font-semibold text-[#7D5211] underline cursor-pointer"
                >
                  Corrigir / buscar online
                </button>
                <span className="opacity-40">•</span>
                <button
                  type="button"
                  onClick={() => onUpdateBook(book.id, { dataIssue: undefined }, 'Aviso removido.')}
                  className="text-[#7D5211]/80 hover:underline cursor-pointer"
                >
                  Limpar aviso
                </button>
              </div>
            </div>
          )}

          {/* Header with clickable Cover + Title */}
          <div className="flex gap-3.5 sm:gap-5">
            <div className="w-20 sm:w-28 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCoverMenuOpen((v) => !v);
                  setCoverError(null);
                }}
                className="group relative block w-full rounded-r-md rounded-l-[2px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#B85C38]"
                title="Clique para trocar a foto da capa"
                aria-label="Trocar foto da capa"
              >
                <BookCover book={book} />
                <span className="absolute inset-0 rounded-r-md rounded-l-[2px] bg-[#1D221F]/0 group-hover:bg-[#1D221F]/45 transition-colors flex items-center justify-center">
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex flex-col items-center gap-1 text-white text-[10px] font-semibold">
                    <Camera className="w-4 h-4" />
                    Trocar capa
                  </span>
                </span>
                <span
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#1D221F] text-[#FAF6EE] border-2 border-[#FFFDF9] shadow-md flex items-center justify-center"
                  aria-hidden="true"
                >
                  {coverSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>
              <span className="block text-[9px] text-[#767E78] text-center mt-2 leading-tight">
                Toque para trocar
              </span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.bg} ${statusMeta.text}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                  {statusMeta.label}
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1D221F] leading-tight mt-2 break-words">
                  {book.title}
                </h2>
                <p className="text-sm text-[#4B534E] font-medium mt-1 break-words">{book.author}</p>
              </div>
              <div className="pt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#767E78]">
                {book.year && <span>{book.year}</span>}
                {book.pages && <span>• {book.pages} págs.</span>}
                <span>• {book.genre}</span>
              </div>
              {book.rating ? (
                <div className="flex items-center gap-0.5 pt-2">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= (book.rating || 0) ? 'fill-[#C48A3A] text-[#C48A3A]' : 'text-[#E2D9C9]'
                      }`}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Inline Cover Replacement Menu */}
          {coverMenuOpen && (
            <div className="rounded-xl border border-[#D8CEBC] bg-[#FBF7F0] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1D221F] flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#B85C38]" />
                  Trocar foto da capa
                </span>
                <button
                  type="button"
                  onClick={() => setCoverMenuOpen(false)}
                  className="p-1 rounded hover:bg-[#EFE9DE] text-[#767E78] cursor-pointer"
                  aria-label="Fechar opções de capa"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={coverSaving}
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Tirar foto
                </button>
                <button
                  type="button"
                  disabled={coverSaving}
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#D8CEBC] hover:bg-[#EFE9DE] text-[#1D221F] text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Galeria / Arquivo
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] text-[#767E78] flex items-center gap-1">
                  <Link2 className="w-3 h-3" />
                  Ou cole a URL da imagem da capa:
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={coverUrlDraft}
                    onChange={(e) => setCoverUrlDraft(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D8CEBC] bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoverUrl}
                    className="px-3 py-1.5 rounded-lg bg-[#B85C38] hover:bg-[#97482A] text-white text-xs font-medium shrink-0 cursor-pointer"
                  >
                    Aplicar
                  </button>
                </div>
              </div>

              {coverError && (
                <p className="text-[11px] text-[#9A2E26] flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {coverError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E2D9C9]">
                <button
                  type="button"
                  onClick={() => {
                    setCoverMenuOpen(false);
                    setSearchQuery([book.title, book.author].filter(Boolean).join(' ').trim());
                    setSelectedIssues(['Foto da capa']);
                    setIssuePanelOpen(true);
                  }}
                  className="text-[11px] font-medium text-[#24473A] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Search className="w-3 h-3" />
                  Buscar capa/dados online
                </button>
                {book.coverUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    className="text-[11px] font-medium text-[#9A2E26] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ImageOff className="w-3 h-3" />
                    Remover foto
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quick Reading Status Switch */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78]">
              Status de leitura
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { v: 'lido', label: 'Lido' },
                  { v: 'lendo', label: 'Lendo' },
                  { v: 'nao_lido', label: 'Não lido' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => onChangeReadStatus(book.id, opt.v)}
                  className={`py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    book.readStatus === opt.v
                      ? 'bg-[#24473A] text-white border-[#24473A]'
                      : 'bg-white text-[#4B534E] border-[#E2D9C9] hover:bg-[#F6F2EA]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Physical Location Card */}
          <div className="rounded-xl border border-[#D8CEBC] bg-[#FBF7F0] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#B85C38]" />
                Localização física
              </div>
              <div className="font-mono text-base font-semibold text-[#1D221F]">{locCode}</div>
              <div className="text-xs text-[#4B534E] break-words">
                {getShelfDisplayName(book.shelfId, shelves)}
                {shelf?.shelfLabels?.[book.shelfLevel] ? ` · ${shelf.shelfLabels[book.shelfLevel]}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onLocateOnShelf(book);
                onClose();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium shrink-0 cursor-pointer"
            >
              Ver estante
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Active Loan Status */}
          {activeLoan ? (
            <div
              className={`rounded-xl border p-4 space-y-3 ${
                overdue
                  ? 'bg-[#FBE9E7] border-[#E4B4AD]'
                  : 'bg-[#F7EFE0] border-[#E6CE9E]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    overdue ? 'text-[#9A2E26]' : 'text-[#875813]'
                  }`}
                >
                  {overdue ? <AlertCircle className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  {overdue ? `Empréstimo atrasado (${overdueDays} dia${overdueDays > 1 ? 's' : ''})` : 'Livro emprestado'}
                </span>
              </div>
              <div className="text-sm text-[#1D221F]">
                <p>
                  Com <strong className="font-semibold">{activeLoan.borrowerName}</strong>
                  {activeLoan.borrowerContact ? ` (${activeLoan.borrowerContact})` : ''}
                </p>
                <p className="text-xs text-[#4B534E] mt-1">
                  Emprestado em {formatDateBR(activeLoan.loanDate)} · Devolução prevista:{' '}
                  <strong>{formatDateBR(activeLoan.dueDate)}</strong>
                </p>
                {activeLoan.notes && (
                  <p className="text-xs italic text-[#4B534E] mt-1">“{activeLoan.notes}”</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onReturnLoan(activeLoan.id)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Registrar devolução agora
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenLend(book)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#B85C38]/40 bg-[#B85C38]/8 hover:bg-[#B85C38]/15 text-[#97482A] text-sm font-medium transition-colors cursor-pointer"
            >
              <HandHeart className="w-4 h-4" />
              Registrar empréstimo deste livro
            </button>
          )}

          {/* Synopsis & Notes */}
          {(book.synopsis || book.notes) && (
            <div className="space-y-3">
              {book.synopsis && (
                <div>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] mb-1">
                    Sinopse
                  </h4>
                  <p className="text-sm text-[#4B534E] leading-relaxed">{book.synopsis}</p>
                </div>
              )}
              {book.notes && (
                <div className="p-3 rounded-lg bg-[#F6F2EA] border border-[#E2D9C9]">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] mb-1">
                    Anotações pessoais
                  </h4>
                  <p className="text-xs text-[#1D221F] leading-relaxed">{book.notes}</p>
                </div>
              )}
            </div>
          )}

          {/* Technical details */}
          <div className="grid grid-cols-2 gap-3 text-xs border-t border-[#E2D9C9] pt-4">
            <div>
              <span className="text-[#767E78] block">ISBN / Código</span>
              <span className="font-mono font-medium text-[#1D221F] break-all">{formatIsbn(book.isbn)}</span>
            </div>
            <div>
              <span className="text-[#767E78] block">Editora</span>
              <span className="font-medium text-[#1D221F]">{book.publisher || '—'}</span>
            </div>
            <div>
              <span className="text-[#767E78] block">Idioma</span>
              <span className="font-medium text-[#1D221F]">{book.language || 'Português'}</span>
            </div>
            <div>
              <span className="text-[#767E78] block">Cadastrado em</span>
              <span className="font-medium text-[#1D221F]">{formatDateBR(book.createdAt)}</span>
            </div>
          </div>

          {/* Generated Barcode & QR Code */}
          <div className="rounded-xl border border-[#E2D9C9] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Etiqueta & Código de Barras
              </span>
              <button
                type="button"
                onClick={() => {
                  onGenerateLabel(book.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B85C38] hover:underline cursor-pointer shrink-0"
              >
                <Tag className="w-3 h-3" />
                Imprimir etiqueta
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <div className="max-w-full overflow-x-auto">
                <BarcodeDisplay value={book.isbn} height={44} width={1.35} fontSize={10} />
              </div>
              <div className="shrink-0 border border-[#E2D9C9] p-1 rounded-md">
                <QrCodeDisplay value={qrPayload} size={62} />
              </div>
            </div>
          </div>

          {/* Loan History */}
          {bookLoans.length > 0 && (
            <div className="space-y-2 border-t border-[#E2D9C9] pt-4">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#767E78]">
                Histórico de empréstimos ({bookLoans.length})
              </h4>
              <div className="space-y-2">
                {bookLoans.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-lg bg-[#F6F2EA] border border-[#E2D9C9]"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#1D221F] truncate">{l.borrowerName}</p>
                      <p className="text-[11px] text-[#767E78]">
                        {formatDateBR(l.loanDate)} →{' '}
                        {l.returnedAt ? `Devolvido ${formatDateBR(l.returnedAt)}` : `Prev. ${formatDateBR(l.dueDate)}`}
                      </p>
                    </div>
                    {l.returnedAt ? (
                      <CheckCircle2 className="w-4 h-4 text-[#24473A] shrink-0" />
                    ) : (
                      <Clock className={`w-4 h-4 shrink-0 ${isLoanOverdue(l) ? 'text-[#B4372F]' : 'text-[#C48A3A]'}`} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[#E2D9C9] bg-[#FBF7F0] flex flex-wrap items-center justify-between gap-2 shrink-0">
          {confirmDelete ? (
            <div className="flex items-center gap-2 w-full justify-between">
              <span className="text-xs font-medium text-[#9A2E26]">Excluir este livro?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(book);
                    setConfirmDelete(false);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#B4372F] hover:bg-[#932B24] text-white cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium text-[#9A2E26] hover:bg-[#FBE9E7] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIssues(book.dataIssue?.fields || []);
                    setIssueNote(book.dataIssue?.note || '');
                    setSearchQuery([book.title, book.author].filter(Boolean).join(' ').trim());
                    setSearchResults([]);
                    setSearchAttempted(false);
                    setIssuePanelOpen(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    book.dataIssue
                      ? 'bg-[#F7EFE0] text-[#7D5211] border border-[#E5C9A8]'
                      : 'text-[#875813] hover:bg-[#F7EFE0]'
                  }`}
                  title="Informar dados errados ou buscar livro correto"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Dados errados
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(book);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-[#1D221F] hover:bg-[#313834] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar livro
              </button>
            </>
          )}
        </div>

        {/* Overlay Modal: Informar dados errados & buscar livro correto */}
        {issuePanelOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1D221F]/60 backdrop-blur-[2px] p-2.5 sm:p-4">
            <div className="bg-[#FFFDF9] border border-[#E2D9C9] rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#E2D9C9] bg-[#FBF7F0] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Flag className="w-4 h-4 text-[#B9832F] shrink-0" />
                  <h3 className="font-display text-base font-semibold text-[#1D221F] truncate">
                    Informar dados errados
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIssuePanelOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[#EFE9DE] text-[#4B534E] cursor-pointer"
                  aria-label="Fechar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
                {/* Checkboxes */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#4B534E]">
                    Qual dado está errado?
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ISSUE_OPTIONS.map((opt) => {
                      const active = selectedIssues.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleIssueOption(opt)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#B85C38] text-white border-[#B85C38]'
                              : 'bg-white text-[#4B534E] border-[#D8CEBC] hover:bg-[#F6F2EA]'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={issueNote}
                    onChange={(e) => setIssueNote(e.target.value)}
                    placeholder="Observação opcional (ex: autor correto, edição certa...)"
                    className="w-full px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                  />
                </div>

                {/* Buscar pela imagem da capa */}
                <div className="rounded-xl border border-[#E2D9C9] bg-[#FBF7F0] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1D221F] flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-[#24473A]" />
                      Buscar pela imagem da capa
                    </span>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="text-[11px] font-medium text-[#B85C38] hover:underline cursor-pointer"
                    >
                      Trocar foto
                    </button>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-12 shrink-0">
                      <BookCover book={book} size="sm" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      {isPublicCoverUrl ? (
                        <>
                          <p className="text-[11px] text-[#4B534E] leading-relaxed">
                            Você pode pesquisar esta capa diretamente no Google Lens para confirmar o livro correto:
                          </p>
                          <a
                            href={`https://lens.google.com/uploadbyurl?url=${encodeURIComponent(book.coverUrl!)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#D8CEBC] hover:bg-[#EFE9DE] text-[#1D221F] text-xs font-medium"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#24473A]" />
                            Buscar esta capa no Google Lens
                          </a>
                        </>
                      ) : (
                        <>
                          <p className="text-[11px] text-[#4B534E] leading-relaxed">
                            {isLocalCoverImage
                              ? 'Como esta foto foi enviada do dispositivo, a busca reversa automática de imagem não funciona direto neste site estático (sem servidor). Abra o Google Lens para identificar a foto ou digite abaixo o título/autor visível na capa.'
                              : 'Nenhuma capa enviada ainda. Envie uma foto da capa ou digite o título/autor abaixo para localizar os dados corretos.'}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => cameraInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#24473A] text-white text-[11px] font-medium cursor-pointer"
                            >
                              <Camera className="w-3 h-3" />
                              Fotografar capa
                            </button>
                            <a
                              href="https://lens.google.com/"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#D8CEBC] text-[#1D221F] text-[11px] font-medium"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Abrir Google Lens
                            </a>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Search correct book online by title/author */}
                <form onSubmit={handleSearchCorrectData} className="space-y-2.5">
                  <label className="text-xs font-semibold text-[#1D221F] block">
                    Buscar livro correto por título ou autor
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Digite o título e/ou autor da capa..."
                      className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#24473A]/30"
                    />
                    <button
                      type="submit"
                      disabled={searching || !searchQuery.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] disabled:opacity-50 text-white text-xs font-medium cursor-pointer shrink-0"
                    >
                      {searching ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                      {searching ? 'Buscando...' : 'Buscar dados'}
                    </button>
                  </div>
                </form>

                {/* Results list */}
                {searchResults.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-[#767E78]">
                      Escolha o livro correto para atualizar:
                    </p>
                    {searchResults.map((cand, idx) => (
                      <div
                        key={`${cand.title}-${cand.author}-${idx}`}
                        className="rounded-xl border border-[#E2D9C9] bg-white p-2.5 flex items-start gap-3"
                      >
                        <div className="w-11 shrink-0">
                          <BookCover
                            size="sm"
                            book={{
                              title: cand.title,
                              author: cand.author,
                              coverUrl: cand.coverUrl,
                              spineColor: '#24473A',
                              genre: cand.genre || 'Geral',
                              year: cand.year,
                            }}
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="font-display text-xs font-semibold text-[#1D221F] line-clamp-2">
                            {cand.title}
                          </p>
                          <p className="text-[11px] text-[#4B534E] truncate">
                            {cand.author || 'Autor não informado'}
                          </p>
                          <p className="text-[10px] text-[#767E78]">
                            {cand.source}
                            {cand.year ? ` • ${cand.year}` : ''}
                            {cand.publisher ? ` • ${cand.publisher}` : ''}
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleApplyCandidate(cand, 'tudo')}
                              className="px-2 py-1 rounded-md bg-[#B85C38] hover:bg-[#97482A] text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Usar tudo
                            </button>
                            {cand.coverUrl && (
                              <button
                                type="button"
                                onClick={() => handleApplyCandidate(cand, 'capa')}
                                className="px-2 py-1 rounded-md bg-[#E3ECE7] hover:bg-[#D1E0D8] text-[#1E4636] text-[10px] font-medium cursor-pointer"
                              >
                                Só capa
                              </button>
                            )}
                            {cand.author && (
                              <button
                                type="button"
                                onClick={() => handleApplyCandidate(cand, 'autor')}
                                className="px-2 py-1 rounded-md bg-[#EFE9DE] hover:bg-[#E2D9C9] text-[#4B534E] text-[10px] font-medium cursor-pointer"
                              >
                                Só autor
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {searchAttempted && !searching && searchResults.length === 0 && (
                  <p className="text-xs text-[#7D5211] bg-[#F7EFE0] border border-[#E5C9A8] rounded-lg px-3 py-2">
                    Nenhum livro encontrado para “{searchQuery}”. Tente simplificar o título ou editar manualmente.
                  </p>
                )}
              </div>

              <div className="px-4 sm:px-5 py-3 border-t border-[#E2D9C9] bg-[#FBF7F0] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIssuePanelOpen(false);
                    onClose();
                    onEdit(book);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8CEBC] bg-white hover:bg-[#EFE9DE] text-[#1D221F] text-xs font-medium cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar manualmente
                </button>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIssuePanelOpen(false)}
                    className="px-3 py-2 rounded-lg text-xs font-medium text-[#4B534E] hover:bg-[#EFE9DE] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveIssueFlag}
                    className="px-3.5 py-2 rounded-lg bg-[#24473A] hover:bg-[#1B362C] text-white text-xs font-semibold cursor-pointer"
                  >
                    Salvar aviso
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
