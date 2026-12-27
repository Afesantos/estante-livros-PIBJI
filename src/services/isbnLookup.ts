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
 * Resolve nomes de autores da Open Library a partir de chaves /authors/OL...A
 */
async function resolveOpenLibraryAuthors(
  authors: Array<{ key?: string; name?: string; author?: { key?: string } }>
): Promise<string> {
  const names = await Promise.all(
    authors.map(async (a) => {
      if (a.name) return a.name.trim();
      const key = a.key || a.author?.key;
      if (!key) return '';
      try {
        const aRes = await fetch(`https://openlibrary.org${key}.json`);
        if (!aRes.ok) return '';
        const aData = await aRes.json();
        return aData.name ? String(aData.name).trim() : '';
      } catch {
        return '';
      }
    })
  );
  return names.filter(Boolean).join(', ');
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
    const items = Array.isArray(data?.items) ? data.items : [];
    if (items.length === 0) return null;

    const cleanedTarget = cleanIsbn(isbn);
    const exactItem = items.find(
      (entry: { volumeInfo?: { industryIdentifiers?: { identifier?: string }[] } }) => {
        const ids = entry?.volumeInfo?.industryIdentifiers || [];
        return ids.some((idObj) => cleanIsbn(String(idObj.identifier || '')) === cleanedTarget);
      }
    );
    const item = (exactItem || items[0])?.volumeInfo;
    if (!item || !item.title) return null;

    const yearMatch = String(item.publishedDate || '').match(/\d{4}/);
    const thumb = item.imageLinks?.thumbnail || item.imageLinks?.smallThumbnail;

    return {
      isbn: cleanedTarget,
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
 * 3) Open Library API (com fallback para resolver /isbn/{isbn}.json e /works/{id}.json)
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

    if (!author) {
      try {
        const isbnRes = await fetch(`https://openlibrary.org/isbn/${encodeURIComponent(isbn)}.json`);
        if (isbnRes.ok) {
          const isbnData = await isbnRes.json();
          if (Array.isArray(isbnData.authors) && isbnData.authors.length > 0) {
            author = await resolveOpenLibraryAuthors(isbnData.authors);
          }
          // Fallback extra: algumas edições só trazem os autores no registro da obra (/works/...)
          if (!author && Array.isArray(isbnData.works) && isbnData.works.length > 0) {
            const workKey = isbnData.works[0]?.key;
            if (workKey) {
              const wRes = await fetch(`https://openlibrary.org${workKey}.json`);
              if (wRes.ok) {
                const wData = await wRes.json();
                if (Array.isArray(wData.authors) && wData.authors.length > 0) {
                  author = await resolveOpenLibraryAuthors(wData.authors);
                }
              }
            }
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
 * 4) Fallback por registro de busca livre no Google Books (sem prefixo "isbn:")
 */
async function lookupGoogleBooksFreeSearch(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(isbn)}&maxResults=5`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    if (items.length === 0) return null;

    const cleanedTarget = cleanIsbn(isbn);
    const exactItem = items.find(
      (entry: { volumeInfo?: { industryIdentifiers?: { identifier?: string }[] } }) => {
        const ids = entry?.volumeInfo?.industryIdentifiers || [];
        return ids.some((idObj) => cleanIsbn(String(idObj.identifier || '')) === cleanedTarget);
      }
    );
    const item = (exactItem || items[0])?.volumeInfo;
    if (!item || !item.title) return null;

    const yearMatch = String(item.publishedDate || '').match(/\d{4}/);
    const thumb = item.imageLinks?.thumbnail || item.imageLinks?.smallThumbnail;

    return {
      isbn: cleanedTarget,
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
      source: 'Google Books (busca livre)',
    };
  } catch {
    return null;
  }
}

/**
 * 5) Fallback por registro de busca livre na Open Library (/search.json?q=...)
 */
async function lookupOpenLibrarySearch(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(isbn)}&limit=5`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const docs = Array.isArray(data?.docs) ? data.docs : [];
    if (docs.length === 0) return null;

    const doc = docs[0];
    if (!doc || !doc.title) return null;

    const coverUrl = doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : undefined;

    return {
      isbn: cleanIsbn(isbn),
      title: String(doc.title).trim(),
      subtitle: doc.subtitle ? String(doc.subtitle).trim() : undefined,
      author: extractAuthors(doc.author_name),
      publisher:
        Array.isArray(doc.publisher) && doc.publisher.length > 0
          ? String(doc.publisher[0]).trim()
          : undefined,
      year: doc.first_publish_year ? Number(doc.first_publish_year) : undefined,
      pages: doc.number_of_pages_median ? Number(doc.number_of_pages_median) : undefined,
      genre:
        Array.isArray(doc.subject) && doc.subject.length > 0
          ? String(doc.subject[0]).trim()
          : 'Geral',
      language: 'Português',
      coverUrl,
      synopsis: undefined,
      source: 'Open Library (registro de busca)',
    };
  } catch {
    return null;
  }
}

/**
 * 5.5) Fallback via Mercado Livre (MLB) — útil para livros brasileiros antigos/esgotados
 */
async function lookupMercadoLivre(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetch(
      `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(isbn)}&limit=3`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    if (results.length === 0) return null;

    const item = results[0];
    if (!item || !item.title) return null;

    const attrValue = (id: string) => {
      const attrs = Array.isArray(item.attributes) ? item.attributes : [];
      const found = attrs.find((a: { id?: string; value_name?: string }) => a.id === id);
      return found?.value_name ? String(found.value_name).trim() : '';
    };

    const yearMatch = attrValue('PUBLICATION_YEAR').match(/\d{4}/);
    const thumb = item.thumbnail
      ? String(item.thumbnail).replace(/^http:/, 'https:').replace('-I.jpg', '-O.jpg')
      : undefined;

    return {
      isbn: cleanIsbn(isbn),
      title: String(item.title).trim(),
      author: attrValue('AUTHOR'),
      publisher: attrValue('PUBLISHER') || undefined,
      year: yearMatch ? Number(yearMatch[0]) : undefined,
      pages: attrValue('NUMBER_OF_PAGES')
        ? Number(attrValue('NUMBER_OF_PAGES').replace(/\D/g, ''))
        : undefined,
      genre: 'Geral',
      language: 'Português',
      coverUrl: thumb,
      synopsis: undefined,
      source: 'Mercado Livre',
    };
  } catch {
    return null;
  }
}

/**
 * 6) Busca complementar por título quando todas as consultas por ISBN retornam sem autor.
 */
async function lookupAuthorByTitle(title: string): Promise<string> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return '';
  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(cleanTitle)}&maxResults=3`
    );
    if (!res.ok) return '';
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const entry of items) {
      const a = extractAuthors(entry?.volumeInfo?.authors);
      if (a) return a;
    }
  } catch {
    // Ignora falha
  }
  return '';
}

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
    lookupGoogleBooksFreeSearch,
    lookupOpenLibrarySearch,
    lookupMercadoLivre,
  ];

  for (const fn of sources) {
    for (const candidate of candidates) {
      const res = await fn(candidate);
      if (!res) continue;

      if (!bestResult) {
        bestResult = { ...res, isbn: cleaned };
      } else {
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

      if (bestResult.title && bestResult.author) {
        return bestResult;
      }
    }
  }

  // Último fallback: se achou o título mas nenhuma base trouxe o autor, tenta por título
  if (bestResult && bestResult.title && !bestResult.author) {
    const inferredAuthor = await lookupAuthorByTitle(bestResult.title);
    if (inferredAuthor) {
      bestResult.author = inferredAuthor;
    }
  }

  return bestResult;
}

/**
 * Busca livros por título, autor ou termo livre (usada no modal de "Dados errados" do BookDetailDrawer).
 */
export async function searchBooksByQuery(query: string): Promise<IsbnLookupResult[]> {
  const q = query.trim();
  if (!q) return [];

  const results: IsbnLookupResult[] = [];

  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=8`
    );
    if (res.ok) {
      const data = await res.json();
      const items = Array.isArray(data?.items) ? data.items : [];
      for (const entry of items) {
        const info = entry?.volumeInfo;
        if (!info || !info.title) continue;

        const ids = Array.isArray(info.industryIdentifiers) ? info.industryIdentifiers : [];
        const isbn13 = ids.find((i: { type?: string; identifier?: string }) => i.type === 'ISBN_13')?.identifier;
        const isbn10 = ids.find((i: { type?: string; identifier?: string }) => i.type === 'ISBN_10')?.identifier;
        const yearMatch = String(info.publishedDate || '').match(/\d{4}/);
        const thumb = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail;

        results.push({
          isbn: isbn13 || isbn10 ? cleanIsbn(String(isbn13 || isbn10)) : '',
          title: String(info.title).trim(),
          subtitle: info.subtitle ? String(info.subtitle).trim() : undefined,
          author: extractAuthors(info.authors),
          publisher: info.publisher ? String(info.publisher).trim() : undefined,
          year: yearMatch ? Number(yearMatch[0]) : undefined,
          pages: info.pageCount ? Number(info.pageCount) : undefined,
          genre:
            Array.isArray(info.categories) && info.categories.length > 0
              ? String(info.categories[0]).trim()
              : 'Geral',
          language: info.language === 'pt' ? 'Português' : info.language || 'Português',
          coverUrl: thumb ? String(thumb).replace(/^http:/, 'https:') : undefined,
          synopsis: info.description ? String(info.description).trim() : undefined,
          source: 'Google Books',
        });
      }
    }
  } catch {
    // Ignora falha do Google Books e tenta Open Library
  }

  try {
    const res = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=5`
    );
    if (res.ok) {
      const data = await res.json();
      const docs = Array.isArray(data?.docs) ? data.docs : [];
      for (const doc of docs) {
        if (!doc || !doc.title) continue;
        const rawIsbn = Array.isArray(doc.isbn) && doc.isbn.length > 0 ? String(doc.isbn[0]) : '';
        const coverUrl = doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : undefined;

        results.push({
          isbn: rawIsbn ? cleanIsbn(rawIsbn) : '',
          title: String(doc.title).trim(),
          subtitle: doc.subtitle ? String(doc.subtitle).trim() : undefined,
          author: extractAuthors(doc.author_name),
          publisher:
            Array.isArray(doc.publisher) && doc.publisher.length > 0
              ? String(doc.publisher[0]).trim()
              : undefined,
          year: doc.first_publish_year ? Number(doc.first_publish_year) : undefined,
          pages: doc.number_of_pages_median ? Number(doc.number_of_pages_median) : undefined,
          genre:
            Array.isArray(doc.subject) && doc.subject.length > 0
              ? String(doc.subject[0]).trim()
              : 'Geral',
          language: 'Português',
          coverUrl,
          synopsis: undefined,
          source: 'Open Library',
        });
      }
    }
  } catch {
    // Ignora falha da Open Library
  }

  return results;
}
