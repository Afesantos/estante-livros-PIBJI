export type BookStatus = 'available' | 'loaned' | 'borrowed' | 'partially_loaned';

export type LoanDirection = 'lent' | 'borrowed';

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

export interface ShelfLocation {
  /** Nome ou código da estante/setor (ex: "Estante A", "Sala", "Escritório") */
  bookcase: string;
  /** Número ou nome da prateleira (ex: 1, 2, 3...) */
  shelf: number;
  /** Posição horizontal na prateleira: Esquerda, Centro, Direita ou número */
  position: string;
  /** Observação adicional (ex: "Atrás dos livros de ficção", "Corredor 2") */
  notes?: string;
}

export interface LoanRecord {
  id: string;
  bookId: string;
  /** 'lent' = emprestei para alguém | 'borrowed' = peguei emprestado de alguém */
  direction: LoanDirection;
  /** Nome da pessoa (quem pegou emprestado ou quem emprestou para o usuário) */
  borrowerName: string;
  borrowerContact?: string;
  /** Usuário que registrou / participa do empréstimo */
  userId?: string;
  loanDate: string; // ISO date string
  dueDate?: string; // ISO date string
  returnDate?: string; // ISO date string when returned
  notes?: string;
}

export interface Book {
  id: string;
  title: string;
  authors: string[];
  isbn?: string;
  barcode?: string;
  qrData?: string;
  publisher?: string;
  publishedYear?: string;
  pageCount?: number;
  category?: string;
  /** Breve resumo / sinopse do livro */
  summary: string;
  /** URL da capa ou imagem capturada em base64 */
  coverUrl?: string;
  /** Quantidade de exemplares deste mesmo livro na estante (padrão: 1) */
  quantity: number;
  /** Localização física na estante */
  location: ShelfLocation;
  status: BookStatus;
  currentLoanId?: string;
  createdAt: string;
  updatedAt: string;
}

export type AppTab = 'books' | 'locator' | 'loans' | 'add';
