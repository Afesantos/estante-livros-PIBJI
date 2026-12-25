import { cleanIsbn } from '../utils/location';

export interface IsbnLookupResult {
  isbn: string;
  title: string;
  subtitle?: string;
  author: string;
  publisher?: string;
  year?: number;
  pages?: number;
  genre?: string;
  language?: string;
  coverUrl?: string;
  synopsis?: string;
  source: string;
}

/**
 * Normaliza o campo de autor vindo de diferentes APIs (string, array de strings, array de objetos).
 */
function extractAuthors(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((entry) => {
        if (typeof entry === 'string') return entry.trim();
        if (entry && typeof entry === 'object') {
          const obj = entry as { name?: string; nome?: string; key?: string };
          return (obj.name || obj.nome || '').trim();
        }
        return '';
      })
      .filter(Boolean)
      .join(', ');
  }
  return '';
}

/**
 * Converte um ISBN-13 (978...) em ISBN-10 caso possível.
 * Livros antigos frequentemente só estão indexados pelo ISBN-10 em APIs internacionais.
 */
function isbn13ToIsbn10(isbn13: string): string | null {
  const digits = cleanIsbn(isbn13);
  if (digits.length !== 13 || !digits.startsWith('978')) return null;
  const body = digits.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(body[i], 10) * (10 - i);
  }
  const remainder = (11 - (sum % 11)) % 11;
  const check = remainder === 10 ? 'X' : String(remainder);
  return body + check;
}

/**
 * 1) BrasilAPI (/api/isbn/v1/{isbn}) — consulta bases brasileiras (CBL, Mercado Editorial)
 */
async function lookupBrasilApi(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetch(`https://brasilapi.com.br/api/isbn/v1/${isbn}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.title) return null;

    return {
      isbn: data.isbn ? cleanIsbn(String(data.isbn)) : isbn,
      title: String(data.title).trim(),
      subtitle: data.subtitle ? String(data.subtitle).trim() : undefined,
      author: extractAuthors(data.authors),
      publisher: data.publisher ? String(data.publisher).trim() : undefined,
      year: data.year ? Number(data.year) : undefined,
      pages: data.page_count ? Number(data.page_count) : undefined,
      genre:
        Array.isArray(data.subjects) && data.subjects.length > 0
          ? String(data.subjects[0]).trim()
          : 'Geral',
      language: 'Português',
      coverUrl: data.cover_url ? String(data.cover_url) : undefined,
      synopsis: data.synopsis ? String(data.synopsis).trim() : undefined,
      source: 'BrasilAPI / CBL',
    };
  } catch {
    return null;
  }
}

/**
 * 2) Google Books API
 */
async function lookupGoogleBooks(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.items?.[0]?.volumeInfo;
    if (!item || !item.title) return null;

    const yearMatch = String(item.publishedDate || '').match(/\d{4}/);
    const thumb = item.imageLinks?.thumbnail || item.imageLinks?.smallThumbnail;

    return {
      isbn,
      title: String(item.title).trim(),
      subtitle: item.subtitle ? String(item.subtitle).trim() : undefined,
      author: extractAuthors(item.authors),
      publisher: item.publisher ? String(item.publisher).trim() : undefined,
      year: yearMatch ? Number(yearMatch[0]) : undefined,
      pages: item.pageCount ? Number(item.pageCount) : undefined,
      genre:
        Array.isArray(item.categories) && item.categories.length > 0
          ? String(item.categories[0]).trim()
          : 'Geral',
      language: item.language === 'pt' ? 'Português' : item.language || 'Português',
      coverUrl: thumb ? String(thumb).replace(/^http:/, 'https:') : undefined,
      synopsis: item.description ? String(item.description).trim() : undefined,
      source: 'Google Books',
    };
  } catch {
    return null;
  }
}

/**
 * 3) Open Library API (com fallback para resolver /authors/OL...A.json quando só vem a key)
 */
async function lookupOpenLibrary(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const key = `ISBN:${isbn}`;
    const res = await fetch(
      `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(key)}&format=json&jscmd=data`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const info = data?.[key];
    if (!info || !info.title) return null;

    let author = extractAuthors(info.authors);

    // Fallback: se o endpoint data não trouxe o nome, tenta /isbn/{isbn}.json
    if (!author) {
      try {
        const isbnRes = await fetch(`https://openlibrary.org/isbn/${encodeURIComponent(isbn)}.json`);
        if (isbnRes.ok) {
          const isbnData = await isbnRes.json();
          if (Array.isArray(isbnData.authors) && isbnData.authors.length > 0) {
            const names = await Promise.all(
              isbnData.authors.map(async (a: { key?: string; name?: string }) => {
                if (a.name) return a.name.trim();
                if (!a.key) return '';
                try {
                  const aRes = await fetch(`https://openlibrary.org${a.key}.json`);
                  if (!aRes.ok) return '';
                  const aData = await aRes.json();
                  return aData.name ? String(aData.name).trim() : '';
                } catch {
                  return '';
                }
              })
            );
            author = names.filter(Boolean).join(', ');
          }
        }
      } catch {
        // Ignora erro no fallback
      }
    }

    const yearMatch = String(info.publish_date || '').match(/\d{4}/);

    return {
      isbn,
      title: String(info.title).trim(),
      subtitle: info.subtitle ? String(info.subtitle).trim() : undefined,
      author,
      publisher:
        Array.isArray(info.publishers) && info.publishers.length > 0
          ? String(info.publishers[0].name).trim()
          : undefined,
      year: yearMatch ? Number(yearMatch[0]) : undefined,
      pages: info.number_of_pages ? Number(info.number_of_pages) : undefined,
      genre:
        Array.isArray(info.subjects) && info.subjects.length > 0
          ? String(info.subjects[0].name).trim()
          : 'Geral',
      language: 'Português',
      coverUrl: info.cover?.medium || info.cover?.small || undefined,
      synopsis: undefined,
      source: 'Open Library',
    };
  } catch {
    return null;
  }
}

/**
 * Busca em cascata com preenchimento complementar de autor:
 * Se a primeira fonte encontrar o livro, mas vier SEM autor,
 * consulta as demais fontes para tentar completar apenas o autor (e outros campos vazios).
 */
export async function lookupBookByIsbn(rawIsbn: string): Promise<IsbnLookupResult | null> {
  const cleaned = cleanIsbn(rawIsbn);
  if (!cleaned) return null;

  const candidates = [cleaned];
  const isbn10 = isbn13ToIsbn10(cleaned);
  if (isbn10 && isbn10 !== cleaned) {
    candidates.push(isbn10);
  }

  let bestResult: IsbnLookupResult | null = null;
  const sources: ((isbn: string) => Promise<IsbnLookupResult | null>)[] = [
    lookupBrasilApi,
    lookupGoogleBooks,
    lookupOpenLibrary,
  ];

  for (const fn of sources) {
    for (const candidate of candidates) {
      const res = await fn(candidate);
      if (!res) continue;

      if (!bestResult) {
        bestResult = { ...res, isbn: cleaned };
      } else {
        // Complementa campos que vieram vazios na primeira fonte
        if (!bestResult.author && res.author) bestResult.author = res.author;
        if (!bestResult.publisher && res.publisher) bestResult.publisher = res.publisher;
        if (!bestResult.year && res.year) bestResult.year = res.year;
        if (!bestResult.pages && res.pages) bestResult.pages = res.pages;
        if (!bestResult.coverUrl && res.coverUrl) bestResult.coverUrl = res.coverUrl;
        if (!bestResult.synopsis && res.synopsis) bestResult.synopsis = res.synopsis;
        if ((!bestResult.genre || bestResult.genre === 'Geral') && res.genre && res.genre !== 'Geral') {
          bestResult.genre = res.genre;
        }
      }

      // Já temos título e autor: podemos encerrar sem esperar as outras APIs
      if (bestResult.title && bestResult.author) {
        return bestResult;
      }
    }
  }

  return bestResult;
}
