export interface IsbnBookMetadata {
  title?: string;
  subtitle?: string;
  author?: string;
  publisher?: string;
  year?: number;
  pages?: number;
  coverUrl?: string;
  categories?: string[];
  isbn?: string;
  genre?: string;
  language?: string;
  synopsis?: string;
  source?: string;
}

export type IsbnLookupResult = IsbnBookMetadata;

const CACHE_KEY = 'ex-libris:isbn-cache:v2';
const NEGATIVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
const REQUEST_TIMEOUT_MS = 2500;
const memoryCache = new Map<string, IsbnBookMetadata | null>();

interface CacheEntry {
  data: IsbnBookMetadata | null;
  ts: number;
}

function readPersistentCache(): Record<string, CacheEntry> {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CacheEntry>) : {};
  } catch {
    return {};
  }
}

function writePersistentCache(isbn: string, data: IsbnBookMetadata | null): void {
  try {
    const current = readPersistentCache();
    current[isbn] = { data, ts: Date.now() };
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(current));
  } catch {
    // ignora falha de quota do storage
  }
}

async function fetchWithTimeout(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export function isValidIsbn10Checksum(isbn10: string): boolean {
  if (!/^\d{9}[\dX]$/.test(isbn10)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(isbn10[i]) * (10 - i);
  }
  const check = isbn10[9] === 'X' ? 10 : Number(isbn10[9]);
  sum += check;
  return sum % 11 === 0;
}

export function isValidIsbn13Checksum(isbn13: string): boolean {
  if (!/^\d{13}$/.test(isbn13)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(isbn13[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const expected = (10 - (sum % 10)) % 10;
  return expected === Number(isbn13[12]);
}

export const normalizeIsbn = (raw: string): string => {
  const cleaned = raw.replace(/[^0-9Xx]/g, '').toUpperCase();
  if (cleaned.length === 10 && isValidIsbn10Checksum(cleaned)) return cleaned;
  if (cleaned.length === 13 && isValidIsbn13Checksum(cleaned)) return cleaned;
  return '';
};

async function lookupFromGoogleBooks(normalized: string): Promise<IsbnBookMetadata> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(normalized)}&maxResults=1`;
  const response = await fetchWithTimeout(url, REQUEST_TIMEOUT_MS);
  if (!response.ok) throw new Error('Google Books unavailable');

  const data = (await response.json()) as {
    items?: Array<{
      volumeInfo?: {
        title?: string;
        subtitle?: string;
        authors?: string[];
        publisher?: string;
        publishedDate?: string;
        pageCount?: number;
        categories?: string[];
        language?: string;
        description?: string;
        imageLinks?: { thumbnail?: string; smallThumbnail?: string };
      };
    }>;
  };
  const info = data.items?.[0]?.volumeInfo;
  if (!info || !info.title) throw new Error('Not found on Google Books');

  const yearMatch = info.publishedDate?.match(/\d{4}/);
  const rawCover = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail;
  const coverUrl = rawCover ? rawCover.replace(/^http:\/\//i, 'https://') : undefined;

  return {
    isbn: normalized,
    title: info.title,
    subtitle: info.subtitle,
    author: info.authors?.join(', ') || undefined,
    publisher: info.publisher,
    year: yearMatch ? Number(yearMatch[0]) : undefined,
    pages: info.pageCount,
    coverUrl,
    categories: info.categories,
    genre: info.categories?.[0],
    language: info.language,
    synopsis: info.description,
    source: 'Google Books',
  };
}

async function lookupFromOpenLibrary(normalized: string): Promise<IsbnBookMetadata> {
  const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(normalized)}&jscmd=data&format=json`;
  const response = await fetchWithTimeout(url, REQUEST_TIMEOUT_MS);
  if (!response.ok) throw new Error('OpenLibrary unavailable');

  const data = (await response.json()) as Record<
    string,
    {
      title?: string;
      subtitle?: string;
      authors?: Array<{ name?: string }>;
      publishers?: Array<{ name?: string }>;
      publish_date?: string;
      number_of_pages?: number;
      cover?: { medium?: string; large?: string };
      subjects?: Array<{ name?: string }>;
      notes?: string | { value?: string };
    }
  >;
  const entry = data[`ISBN:${normalized}`];
  if (!entry || !entry.title) throw new Error('Not found on OpenLibrary');

  const yearMatch = entry.publish_date?.match(/\d{4}/);
  const categories = entry.subjects?.map((s) => s.name).filter((x): x is string => Boolean(x));
  const synopsis = typeof entry.notes === 'string' ? entry.notes : entry.notes?.value;

  return {
    isbn: normalized,
    title: entry.title,
    subtitle: entry.subtitle,
    author: entry.authors?.map((a) => a.name).filter(Boolean).join(', ') || undefined,
    publisher: entry.publishers?.[0]?.name,
    year: yearMatch ? Number(yearMatch[0]) : undefined,
    pages: entry.number_of_pages,
    coverUrl: entry.cover?.large || entry.cover?.medium,
    categories,
    genre: categories?.[0],
    synopsis,
    source: 'OpenLibrary',
  };
}

async function lookupFromOpenLibrarySearch(normalized: string): Promise<IsbnBookMetadata> {
  const url = `https://openlibrary.org/search.json?isbn=${encodeURIComponent(normalized)}&limit=1`;
  const response = await fetchWithTimeout(url, REQUEST_TIMEOUT_MS);
  if (!response.ok) throw new Error('OpenLibrary search unavailable');

  const data = (await response.json()) as {
    docs?: Array<{
      title?: string;
      author_name?: string[];
      publisher?: string[];
      first_publish_year?: number;
      number_of_pages_median?: number;
      cover_i?: number;
      subject?: string[];
    }>;
  };
  const doc = data.docs?.[0];
  if (!doc || !doc.title) throw new Error('Not found on OpenLibrary Search');

  return {
    isbn: normalized,
    title: doc.title,
    author: doc.author_name?.join(', ') || undefined,
    publisher: doc.publisher?.[0],
    year: doc.first_publish_year,
    pages: doc.number_of_pages_median,
    coverUrl: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
      : undefined,
    categories: doc.subject?.slice(0, 5),
    genre: doc.subject?.[0],
    source: 'OpenLibrary Search',
  };
}

export const lookupIsbnMetadata = async (isbn: string, options?: { bypassCache?: boolean }): Promise<IsbnBookMetadata | null> => {
  const normalized = normalizeIsbn(isbn);
  if (!normalized) return null;

  if (!options?.bypassCache) {
    if (memoryCache.has(normalized)) {
      return memoryCache.get(normalized) ?? null;
    }
    const entry = readPersistentCache()[normalized];
  if (entry) {
    if (entry.data?.title) {
      memoryCache.set(normalized, entry.data);
      return entry.data;
    }
    if (entry.data === null && Date.now() - entry.ts < NEGATIVE_CACHE_TTL_MS) {
      memoryCache.set(normalized, null);
      return null;
    }
  }
  }

  const HARD_TIMEOUT_MS = 4500;
  let hardTimer: number | undefined;
  try {
    const result = await Promise.race<IsbnBookMetadata | null>([
      Promise.any([
        lookupFromGoogleBooks(normalized),
        lookupFromOpenLibrary(normalized),
        lookupFromOpenLibrarySearch(normalized),
      ]),
      new Promise<null>((resolve) => {
        hardTimer = window.setTimeout(() => resolve(null), HARD_TIMEOUT_MS);
      }),
    ]);
    if (result) {
      memoryCache.set(normalized, result);
      writePersistentCache(normalized, result);
      return result;
    }
    memoryCache.set(normalized, null);
    writePersistentCache(normalized, null);
    return null;
  } catch {
    memoryCache.set(normalized, null);
    writePersistentCache(normalized, null);
    return null;
  } finally {
    if (hardTimer !== undefined) {
      window.clearTimeout(hardTimer);
    }
  }
};

export const lookupBookByIsbn = lookupIsbnMetadata;

export const searchBooksByQuery = async (query: string): Promise<IsbnBookMetadata[]> => {
  const q = query.trim();
  if (!q) return [];

  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=10`;
    const response = await fetchWithTimeout(url, REQUEST_TIMEOUT_MS + 1000);
    if (!response.ok) return [];
    const data = (await response.json()) as {
      docs?: Array<{
        title?: string;
        author_name?: string[];
        publisher?: string[];
        first_publish_year?: number;
        number_of_pages_median?: number;
        isbn?: string[];
        cover_i?: number;
        subject?: string[];
      }>;
    };

    const docs = Array.isArray(data.docs) ? data.docs : [];
    return docs.map((doc) => {
      const isbn = doc.isbn?.find((code) => normalizeIsbn(code) !== '') || doc.isbn?.[0];
      const coverUrl = doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
        : undefined;
      return {
        isbn,
        title: doc.title,
        author: doc.author_name?.join(', ') || undefined,
        publisher: doc.publisher?.[0],
        year: doc.first_publish_year,
        pages: doc.number_of_pages_median,
        coverUrl,
        categories: doc.subject?.slice(0, 5),
        genre: doc.subject?.[0],
        source: 'OpenLibrary Search',
      };
    });
  } catch {
    return [];
  }
};
