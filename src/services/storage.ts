import { Book, LoanRecord, UserProfile } from '../types';

const BOOKS_KEY = 'minha_estante_books_v1';
const LOANS_KEY = 'minha_estante_loans_v1';
const USERS_KEY = 'minha_estante_users_v1';
const CURRENT_USER_KEY = 'minha_estante_current_user_v1';

const SAMPLE_BOOKS: Book[] = [
  {
    id: 'book-1',
    title: 'O Senhor dos Anéis: A Sociedade do Anel',
    authors: ['J.R.R. Tolkien'],
    isbn: '9788595084759',
    publisher: 'HarperCollins',
    publishedYear: '2019',
    pageCount: 576,
    category: 'Fantasia',
    summary:
      'Em uma terra fantástica e única, um hobbit recebe de presente de seu tio um anel mágico e maligno que precisa ser destruído antes que caia nas mãos do mal.',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9788595084759-M.jpg',
    quantity: 2,
    location: {
      bookcase: 'Estante A (Sala)',
      shelf: 1,
      position: 'Esquerda',
      notes: 'Ao lado da coleção de O Hobbit',
    },
    status: 'available',
    createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 10).toISOString(),
  },
  {
    id: 'book-2',
    title: 'Código Limpo: Habilidades Práticas do Agile Software',
    authors: ['Robert C. Martin'],
    isbn: '9788576082675',
    publisher: 'Alta Books',
    publishedYear: '2009',
    pageCount: 425,
    category: 'Tecnologia',
    summary:
      'Mesmo um código ruim pode funcionar. Mas se ele não for limpo, pode acabar com uma empresa de desenvolvimento. Este guia apresenta boas práticas para escrever código legível e sustentável.',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9788576082675-M.jpg',
    quantity: 1,
    location: {
      bookcase: 'Estante B (Escritório)',
      shelf: 2,
      position: 'Centro',
      notes: 'Seção de Engenharia de Software',
    },
    status: 'loaned',
    currentLoanId: 'loan-1',
    createdAt: new Date(Date.now() - 86400000 * 20).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 'book-3',
    title: '1984',
    authors: ['George Orwell'],
    isbn: '9788535914849',
    publisher: 'Companhia das Letras',
    publishedYear: '2009',
    pageCount: 416,
    category: 'Ficção Científica',
    summary:
      'Winston Smith vive em uma sociedade totalitária sob vigilância constante do Grande Irmão e trabalha falsificando registros históricos, até começar a questionar o regime.',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9788535914849-M.jpg',
    quantity: 1,
    location: {
      bookcase: 'Estante A (Sala)',
      shelf: 3,
      position: 'Direita',
    },
    status: 'available',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
];

const SAMPLE_LOANS: LoanRecord[] = [
  {
    id: 'loan-1',
    bookId: 'book-2',
    direction: 'lent',
    borrowerName: 'Mariana Silva',
    borrowerContact: '(11) 99999-1234',
    userId: 'user-1',
    loanDate: new Date(Date.now() - 86400000 * 5).toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 86400000 * 9).toISOString().slice(0, 10),
    notes: 'Emprestado para estudo do projeto.',
  },
  {
    id: 'loan-0',
    bookId: 'book-1',
    direction: 'lent',
    borrowerName: 'Carlos Eduardo',
    borrowerContact: 'carlos@email.com',
    userId: 'user-1',
    loanDate: new Date(Date.now() - 86400000 * 30).toISOString().slice(0, 10),
    dueDate: new Date(Date.now() - 86400000 * 16).toISOString().slice(0, 10),
    returnDate: new Date(Date.now() - 86400000 * 15).toISOString().slice(0, 10),
    notes: 'Devolvido em perfeito estado.',
  },
];

const SAMPLE_USERS: UserProfile[] = [
  {
    id: 'user-1',
    name: 'Você (Principal)',
    email: 'usuario@estante.local',
  },
];

export function loadBooks(): Book[] {
  try {
    const raw = localStorage.getItem(BOOKS_KEY);
    if (!raw) {
      localStorage.setItem(BOOKS_KEY, JSON.stringify(SAMPLE_BOOKS));
      return SAMPLE_BOOKS;
    }
    const parsed = JSON.parse(raw) as Book[];
    return parsed.map((b) => ({
      ...b,
      quantity: typeof b.quantity === 'number' && b.quantity > 0 ? b.quantity : 1,
    }));
  } catch {
    return SAMPLE_BOOKS;
  }
}

export function saveBooks(books: Book[]): void {
  localStorage.setItem(BOOKS_KEY, JSON.stringify(books));
}

export function loadLoans(): LoanRecord[] {
  try {
    const raw = localStorage.getItem(LOANS_KEY);
    if (!raw) {
      localStorage.setItem(LOANS_KEY, JSON.stringify(SAMPLE_LOANS));
      return SAMPLE_LOANS;
    }
    return JSON.parse(raw) as LoanRecord[];
  } catch {
    return SAMPLE_LOANS;
  }
}

export function saveLoans(loans: LoanRecord[]): void {
  localStorage.setItem(LOANS_KEY, JSON.stringify(loans));
}

export function loadUsers(): UserProfile[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) {
      localStorage.setItem(USERS_KEY, JSON.stringify(SAMPLE_USERS));
      return SAMPLE_USERS;
    }
    return JSON.parse(raw) as UserProfile[];
  } catch {
    return SAMPLE_USERS;
  }
}

export function saveUsers(users: UserProfile[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function loadCurrentUserId(): string {
  return localStorage.getItem(CURRENT_USER_KEY) || SAMPLE_USERS[0].id;
}

export function saveCurrentUserId(userId: string): void {
  localStorage.setItem(CURRENT_USER_KEY, userId);
}
