export type ReadStatus = 'lido' | 'lendo' | 'nao_lido';

export type SortOption =
  | 'titulo_asc'
  | 'titulo_desc'
  | 'autor_asc'
  | 'localizacao'
  | 'recentes'
  | 'paginas_desc'
  | 'ano_desc';

export type GroupOption = 'nenhum' | 'autor' | 'estante' | 'status' | 'genero';

export type CatalogLayout = 'grid' | 'list' | 'table';

export type ActiveTab = 'catalogo' | 'estantes' | 'emprestimos' | 'etiquetas';

export type LabelTemplate = 'lombada' | 'completa' | 'prateleira';

export interface Bookshelf {
  id: string;
  code: string; // e.g., "A", "B", "EST-1"
  name: string; // e.g., "Estante da Sala"
  room: string; // e.g., "Sala de Estar"
  levels: number; // number of shelves/prateleiras
  accentColor: string; // hex color for shelf tags
  shelfLabels?: Record<number, string>; // optional category name per shelf level
  description?: string;
}

export interface BookDataIssue {
  fields: string[];
  note?: string;
  reportedAt: string; // ISO date
}

export interface Book {
  id: string;
  title: string;
  subtitle?: string;
  author: string;
  isbn: string; // ISBN-13, ISBN-10, or custom internal barcode code
  publisher?: string;
  year?: number;
  pages?: number;
  genre: string;
  language?: string;
  coverUrl?: string;
  spineColor: string;
  readStatus: ReadStatus;
  rating?: number; // 1 to 5
  synopsis?: string;
  notes?: string;
  dataIssue?: BookDataIssue;
  shelfId: string;
  shelfLevel: number; // 1-indexed from top (Prateleira 1 = topo)
  position: number; // 1-indexed from left
  createdAt: string; // ISO date
  finishedAt?: string; // ISO date
}

export interface LoanRecord {
  id: string;
  bookId: string;
  borrowerName: string;
  borrowerContact?: string;
  loanDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  returnedAt?: string; // ISO timestamp or YYYY-MM-DD
  notes?: string;
}

export interface LibraryData {
  version: number;
  shelves: Bookshelf[];
  books: Book[];
  loans: LoanRecord[];
}
