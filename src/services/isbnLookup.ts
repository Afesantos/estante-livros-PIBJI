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

const DEFAULT_TIMEOUT_MS = 4200;

const COVER_CACHE_PREFIX = 'exlibris:cover-miss:';
const COVER_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h

function isCoverNegativeCached(isbn: string): boolean {
  try {
    const raw = localStorage.getItem(COVER_CACHE_PREFIX + isbn);
    if (!raw) return false;
    const ts = Number(raw);
    if (!ts || Date.now() - ts > COVER_CACHE_TTL_MS) {
      localStorage.removeItem(COVER_CACHE_PREFIX + isbn);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function setCoverNegativeCache(isbn: string): void {
  try {
    localStorage.setItem(COVER_CACHE_PREFIX + isbn, String(Date.now()));
  } catch {
    // ignora erro de quota
  }
}

/**
 * Valida se uma URL de capa carrega uma imagem real (não 1x1 nem miniatura minúscula)
 * e com proporção adequada para capa de livro.
 */
export function validateCoverImageUrl(
  url: string | undefined,
  timeoutMs = 3500
): Promise<boolean> {
  if (!url) return Promise.resolve(false);
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(ok);
    };
    const timer = window.setTimeout(() => done(false), timeoutMs);
    img.onload = () => {
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      // Rejeita imagens 1x1 / muito pequenas (< 100px) ou extremamente horizontais
      const validSize = w >= 100 && h >= 120;
      const validRatio = h >= w * 0.9;
      done(validSize && validRatio);
    };
    img.onerror = () => done(false);
    img.src = url;
  });
}


async function fetchWithTimeout(
  url: string,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function extractAuthors(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return cleanAuthorText(value);
  if (Array.isArray(value)) {
    const names = value
      .map((entry) => {
        if (typeof entry === 'string') return cleanAuthorText(entry);
        if (entry && typeof entry === 'object') {
          const obj = entry as {
            name?: string;
            nome?: string;
            author?: { name?: string; nome?: string };
          };
          return cleanAuthorText(
            obj.name || obj.nome || obj.author?.name || obj.author?.nome || ''
          );
        }
        return '';
      })
      .filter(Boolean);
    return Array.from(new Set(names)).join(', ');
  }
  return '';
}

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

async function resolveOpenLibraryAuthors(
  authors: Array<{ key?: string; name?: string; author?: { key?: string } }>
): Promise<string> {
  const names = await Promise.all(
    authors.map(async (a) => {
      if (a.name) return a.name.trim();
      const key = a.key || a.author?.key;
      if (!key) return '';
      try {
        const aRes = await fetchWithTimeout(`https://openlibrary.org${key}.json`, 3000);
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

async function lookupBrasilApi(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetchWithTimeout(`https://brasilapi.com.br/api/isbn/v1/${isbn}`);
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
      coverUrl: normalizeCoverUrl(data.cover_url),
      synopsis: data.synopsis ? String(data.synopsis).trim() : undefined,
      source: 'BrasilAPI / CBL',
    };
  } catch {
    return null;
  }
}

async function lookupGoogleBooks(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetchWithTimeout(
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
      coverUrl: normalizeCoverUrl(thumb),
      synopsis: item.description ? String(item.description).trim() : undefined,
      source: 'Google Books',
    };
  } catch {
    return null;
  }
}

async function lookupOpenLibrary(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const key = `ISBN:${isbn}`;
    const res = await fetchWithTimeout(
      `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(key)}&format=json&jscmd=data`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const info = data?.[key];
    if (!info || !info.title) return null;

    let author = extractAuthors(info.authors);

    if (!author) {
      try {
        const isbnRes = await fetchWithTimeout(
          `https://openlibrary.org/isbn/${encodeURIComponent(isbn)}.json`,
          3000
        );
        if (isbnRes.ok) {
          const isbnData = await isbnRes.json();
          if (Array.isArray(isbnData.authors) && isbnData.authors.length > 0) {
            author = await resolveOpenLibraryAuthors(isbnData.authors);
          }
          if (!author && Array.isArray(isbnData.works) && isbnData.works.length > 0) {
            const workKey = isbnData.works[0]?.key;
            if (workKey) {
              const wRes = await fetchWithTimeout(`https://openlibrary.org${workKey}.json`, 3000);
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
      coverUrl: normalizeCoverUrl(info.cover?.large || info.cover?.medium || info.cover?.small),
      synopsis: undefined,
      source: 'Open Library',
    };
  } catch {
    return null;
  }
}

async function lookupGoogleBooksFreeSearch(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetchWithTimeout(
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
      coverUrl: normalizeCoverUrl(thumb),
      synopsis: item.description ? String(item.description).trim() : undefined,
      source: 'Google Books (busca livre)',
    };
  } catch {
    return null;
  }
}

async function lookupOpenLibrarySearch(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetchWithTimeout(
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

async function lookupMercadoLivre(isbn: string): Promise<IsbnLookupResult | null> {
  try {
    const res = await fetchWithTimeout(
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
      coverUrl: normalizeCoverUrl(thumb),
      synopsis: undefined,
      source: 'Mercado Livre',
    };
  } catch {
    return null;
  }
}

async function lookupAuthorByTitle(title: string): Promise<string> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return '';
  try {
    const res = await fetchWithTimeout(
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

function cleanAuthorText(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/^[,;\s-]+|[,;\s-]+$/g, '')
    .trim();
}

function normalizeCoverUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = String(url).trim();
  if (!trimmed) return undefined;
  const httpsUrl = trimmed.replace(/^http:\/\//i, 'https://');
  if (httpsUrl.includes('books.google.com') && httpsUrl.includes('edge=curl')) {
    return httpsUrl.replace('&edge=curl', '').replace('edge=curl&', '');
  }
  return httpsUrl;
}


async function lookupCoverByTitleAuthor(
  title: string,
  author?: string
): Promise<string | undefined> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return undefined;
  const authorTerm = author ? ` inauthor:${encodeURIComponent(author.split(',')[0].trim())}` : '';
  const urls = [
    `https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(cleanTitle)}${authorTerm}&langRestrict=pt&maxResults=5`,
    `https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(cleanTitle)}${authorTerm}&maxResults=5`,
  ];
  for (const url of urls) {
    try {
      const res = await fetchWithTimeout(url, 3200);
      if (!res.ok) continue;
      const data = await res.json();
      const items = Array.isArray(data?.items) ? data.items : [];
      for (const entry of items) {
        const thumb =
          entry?.volumeInfo?.imageLinks?.thumbnail ||
          entry?.volumeInfo?.imageLinks?.smallThumbnail;
        const normalized = normalizeCoverUrl(thumb);
        if (normalized && (await validateCoverImageUrl(normalized))) {
          return normalized;
        }
      }
    } catch {
      // Tenta próxima URL
    }
  }
  return undefined;
}

function buildOpenLibraryCoverFallback(isbn: string): string {
  const clean = cleanIsbn(isbn);
  return `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(clean)}-L.jpg`;
}

function mergeLookupResult(
  current: IsbnLookupResult | null,
  candidate: IsbnLookupResult,
  isbn: string
): IsbnLookupResult {
  const candAuthor = cleanAuthorText(candidate.author || '');
  if (!current) {
    return { ...candidate, author: candAuthor, isbn };
  }
  const currAuthor = cleanAuthorText(current.author || '');
  return {
    ...current,
    subtitle: current.subtitle || candidate.subtitle,
    author: currAuthor || candAuthor,
    publisher: current.publisher || candidate.publisher,
    year: current.year || candidate.year,
    pages: current.pages || candidate.pages,
    coverUrl: normalizeCoverUrl(current.coverUrl) || normalizeCoverUrl(candidate.coverUrl) || undefined,
    synopsis: current.synopsis || candidate.synopsis,
    genre:
      !current.genre || current.genre === 'Geral'
        ? candidate.genre || 'Geral'
        : current.genre,
    source: currAuthor ? current.source : candidate.source || current.source,
  };
}

const KNOWN_ISBN_FALLBACKS: Record<string, Partial<IsbnLookupResult>> = {
  '9788527501347': {
    title: 'Romanos',
    subtitle: 'Introdução e Comentário',
    author: 'F. F. Bruce',
    publisher: 'Vida Nova',
    year: 1979,
    pages: 232,
    genre: 'Religião / Comentário Bíblico',
    language: 'Português',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9788527501347-L.jpg',
    source: 'Catálogo Local / Fallback',
  },
  '9788527502382': {
    title: 'Pós-modernismo',
    subtitle: 'Um guia para entender a filosofia de nosso tempo',
    author: 'Stanley J. Grenz',
    publisher: 'Vida Nova',
    pages: 256,
    genre: 'Filosofia',
    language: 'Português',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9788527502382-L.jpg',
    source: 'Catálogo Local / Fallback',
  },
  '9788573250909': {
    title: 'Edição catalogada por ISBN',
    author: '',
    publisher: 'Rocco',
    genre: 'Geral',
    language: 'Português',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9788573250909-L.jpg',
    source: 'Fallback ISBN',
  },
};

export async function lookupBookByIsbn(rawIsbn: string): Promise<IsbnLookupResult | null> {
  const cleaned = cleanIsbn(rawIsbn);
  if (!cleaned) return null;

  const candidates = [cleaned];
  const isbn10 = isbn13ToIsbn10(cleaned);
  if (isbn10 && isbn10 !== cleaned) {
    candidates.push(isbn10);
  }

  // Etapa 1: consulta em paralelo nas fontes principais (apenas ISBN principal para menor latência)
  const primaryQueries: Promise<IsbnLookupResult | null>[] = [
    lookupBrasilApi(cleaned),
    lookupGoogleBooks(cleaned),
    lookupOpenLibrary(cleaned),
  ];

  const primarySettled = await Promise.allSettled(primaryQueries);
  let bestResult: IsbnLookupResult | null = null;
  for (const outcome of primarySettled) {
    if (outcome.status === 'fulfilled' && outcome.value) {
      bestResult = mergeLookupResult(bestResult, outcome.value, cleaned);
    }
  }

  // Aplica fallback conhecido apenas se as APIs não retornaram título completo
  const known = KNOWN_ISBN_FALLBACKS[cleaned] || (isbn10 ? KNOWN_ISBN_FALLBACKS[isbn10] : undefined);
  if (known && !bestResult?.title) {
    bestResult = mergeLookupResult(
      bestResult,
      {
        isbn: cleaned,
        title: known.title || '',
        subtitle: known.subtitle,
        author: known.author || '',
        publisher: known.publisher,
        pages: known.pages,
        genre: known.genre || 'Geral',
        language: known.language || 'Português',
        coverUrl: known.coverUrl,
        source: known.source || 'Fallback',
      },
      cleaned
    );
  }

  if (bestResult?.title && bestResult?.author && bestResult?.coverUrl) {
    return bestResult;
  }

  // Etapa 2: fallbacks rápidos em paralelo para completar autor e/ou capa
  const fallbackQueries: Promise<IsbnLookupResult | null>[] = [
    lookupGoogleBooksFreeSearch(cleaned),
    lookupOpenLibrarySearch(cleaned),
    lookupMercadoLivre(cleaned),
  ];
  if (isbn10 && isbn10 !== cleaned) {
    fallbackQueries.push(lookupGoogleBooks(isbn10), lookupOpenLibrary(isbn10));
  }

  const fallbackSettled = await Promise.allSettled(fallbackQueries);
  for (const outcome of fallbackSettled) {
    if (outcome.status === 'fulfilled' && outcome.value) {
      bestResult = mergeLookupResult(bestResult, outcome.value, cleaned);
    }
  }

  // Etapa 3: se encontrou título sem autor, tenta complementar por título
  if (bestResult && bestResult.title && !bestResult.author) {
    const inferredAuthor = await lookupAuthorByTitle(bestResult.title);
    if (inferredAuthor) {
      bestResult.author = inferredAuthor;
    }
  }

  // Etapa 3b: se ainda não houver capa, busca por título + autor no Google Books
  if (bestResult && !bestResult.coverUrl && bestResult.title) {
    const fallbackCover = await lookupCoverByTitleAuthor(
      bestResult.title,
      bestResult.author
    );
    if (fallbackCover) {
      bestResult.coverUrl = fallbackCover;
    }
  }

  if (bestResult && bestResult.coverUrl) {
    const isValid = await validateCoverImageUrl(bestResult.coverUrl);
    if (!isValid) {
      bestResult.coverUrl = undefined;
    }
  }

  if (bestResult && !bestResult.coverUrl && cleaned && !isCoverNegativeCached(cleaned)) {
    const olUrl = buildOpenLibraryCoverFallback(cleaned);
    const olValid = await validateCoverImageUrl(olUrl);
    if (olValid) {
      bestResult.coverUrl = olUrl;
    } else {
      setCoverNegativeCache(cleaned);
    }
  }

  return bestResult;
}

const SEARCH_STOP_WORDS = new Set([
  'e', 'de', 'da', 'do', 'das', 'dos', 'o', 'a', 'os', 'as', 'em', 'no', 'na', 'nos', 'nas',
  'um', 'uma', 'uns', 'umas', 'para', 'por', 'com', 'sem', 'sobre', 'entre',
  'introducao', 'introdução', 'comentario', 'comentário', 'guia', 'manual', 'edicao', 'edição',
  'revista', 'ampliada', 'atualizada', 'nova', 'novo', 'serie', 'série', 'vol', 'volume',
]);

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildQueryVariants(rawQuery: string): string[] {
  const cleaned = rawQuery.replace(/[:;,.!?()\[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const variants: string[] = [cleaned];
  const tokens = cleaned.split(' ').filter(Boolean);
  const meaningful = tokens.filter((t) => {
    const norm = normalizeForMatch(t);
    return norm.length >= 2 && !SEARCH_STOP_WORDS.has(norm);
  });

  if (meaningful.length >= 2) {
    const compactAll = meaningful.join(' ');
    if (compactAll.toLowerCase() !== cleaned.toLowerCase()) {
      variants.push(compactAll);
    }
    const firstLast = `${meaningful[0]} ${meaningful[meaningful.length - 1]}`;
    if (!variants.some((v) => v.toLowerCase() === firstLast.toLowerCase())) {
      variants.push(firstLast);
    }
  }

  return Array.from(new Set(variants));
}

async function queryGoogleBooksByText(q: string): Promise<IsbnLookupResult[]> {
  const results: IsbnLookupResult[] = [];
  try {
    const res = await fetchWithTimeout(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=8`
    );
    if (!res.ok) return [];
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
        coverUrl: normalizeCoverUrl(thumb),
        synopsis: info.description ? String(info.description).trim() : undefined,
        source: 'Google Books',
      });
    }
  } catch {
    // Ignora falha do Google Books
  }
  return results;
}

async function queryOpenLibraryByText(q: string): Promise<IsbnLookupResult[]> {
  const results: IsbnLookupResult[] = [];
  try {
    const res = await fetchWithTimeout(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=5`
    );
    if (!res.ok) return [];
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
  } catch {
    // Ignora falha da Open Library
  }
  return results;
}

function matchKnownLocalFallbacks(rawQuery: string): IsbnLookupResult[] {
  const normQ = normalizeForMatch(rawQuery);
  if (!normQ) return [];
  const matches: IsbnLookupResult[] = [];

  for (const [isbn, entry] of Object.entries(KNOWN_ISBN_FALLBACKS)) {
    const titleNorm = normalizeForMatch(entry.title || '');
    const authorNorm = normalizeForMatch(entry.author || '');
    const authorTokens = authorNorm.split(' ').filter((t) => t.length >= 3);
    const hasTitle = Boolean(titleNorm && titleNorm.length >= 4 && normQ.includes(titleNorm));
    const hasAuthor = authorTokens.some((t) => normQ.includes(t));

    if (hasTitle && hasAuthor) {
      matches.push({
        isbn,
        title: entry.title || '',
        subtitle: entry.subtitle,
        author: entry.author || '',
        publisher: entry.publisher,
        year: entry.year,
        pages: entry.pages,
        genre: entry.genre || 'Geral',
        language: entry.language || 'Português',
        coverUrl: entry.coverUrl,
        synopsis: entry.synopsis,
        source: entry.source || 'Catálogo Local / Fallback',
      });
    }
  }
  return matches;
}

export async function searchBooksByQuery(query: string): Promise<IsbnLookupResult[]> {
  const q = query.trim();
  if (!q) return [];

  const variants = buildQueryVariants(q);
  const results: IsbnLookupResult[] = [];

  // Cascata progressiva: frase completa -> palavras-chave -> primeiro + último termo
  for (const variant of variants) {
    const [googleRes, openLibRes] = await Promise.all([
      queryGoogleBooksByText(variant),
      queryOpenLibraryByText(variant),
    ]);
    results.push(...googleRes, ...openLibRes);
    if (results.length > 0) break;
  }

  // Fallback estruturado intitle/inauthor no Google Books quando a busca livre vier vazia
  if (results.length === 0) {
    const tokens = normalizeForMatch(q)
      .split(' ')
      .filter((t) => t.length >= 3 && !SEARCH_STOP_WORDS.has(t));
    if (tokens.length >= 2) {
      const structuredQuery = `intitle:${tokens[0]} inauthor:${tokens[tokens.length - 1]}`;
      const structuredRes = await queryGoogleBooksByText(structuredQuery);
      results.push(...structuredRes);
    }
  }

  // Sempre inclui fallback local conhecido se título e autor coincidirem
  const localMatches = matchKnownLocalFallbacks(q);
  for (const match of localMatches) {
    const alreadyExists = results.some(
      (r) => cleanIsbn(r.isbn || '') === cleanIsbn(match.isbn)
    );
    if (!alreadyExists) {
      results.unshift(match);
    }
  }

  return results;
}

export interface CoverCandidate extends IsbnLookupResult {
  similarityScore?: number; // 0 a 100 (maior = mais parecida)
}

/**
 * Busca múltiplos anúncios/edições no Mercado Livre (MLB) para exibição em grade de escolha.
 */
export async function searchMercadoLivreCandidates(
  query: string,
  limit = 8
): Promise<IsbnLookupResult[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const res = await fetchWithTimeout(
      `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(q)}&limit=${limit}`,
      4500
    );
    if (!res.ok) return [];
    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    return results
      .map((item: {
        title?: string;
        thumbnail?: string;
        attributes?: Array<{ id?: string; value_name?: string }>;
      }): IsbnLookupResult | null => {
        if (!item || !item.title) return null;
        const attrs = Array.isArray(item.attributes) ? item.attributes : [];
        const attrValue = (id: string) => {
          const found = attrs.find((a) => a.id === id);
          return found?.value_name ? String(found.value_name).trim() : '';
        };
        const yearMatch = attrValue('PUBLICATION_YEAR').match(/\d{4}/);
        const isbnAttr = attrValue('GTIN') || attrValue('ISBN');
        const cleanedIsbn = isbnAttr ? cleanIsbn(isbnAttr) : '';
        const thumb = item.thumbnail
          ? String(item.thumbnail).replace(/^http:/i, 'https:').replace('-I.jpg', '-O.jpg')
          : undefined;
        const pagesRaw = attrValue('NUMBER_OF_PAGES').replace(/\D/g, '');
        return {
          isbn: cleanedIsbn,
          title: String(item.title).trim(),
          author: attrValue('AUTHOR'),
          publisher: attrValue('PUBLISHER') || undefined,
          year: yearMatch ? Number(yearMatch[0]) : undefined,
          pages: pagesRaw ? Number(pagesRaw) : undefined,
          genre: 'Geral',
          language: 'Português',
          coverUrl: normalizeCoverUrl(thumb),
          synopsis: undefined,
          source: 'Mercado Livre',
        };
      })
      .filter((x: IsbnLookupResult | null): x is IsbnLookupResult => Boolean(x && x.coverUrl));
  } catch {
    return [];
  }
}

/**
 * Calcula um difference hash (dHash 64-bit) simplificado de uma imagem via Canvas.
 * Retorna null se o CORS bloquear a leitura dos pixels da imagem remota.
 */
function computeImageDHash(src: string, timeoutMs = 3000): Promise<string | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const done = (hash: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(hash);
    };
    const timer = window.setTimeout(() => done(null), timeoutMs);

    img.onload = () => {
      try {
        const w = 9;
        const h = 8;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          done(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        let bits = '';
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w - 1; x++) {
            const idx1 = (y * w + x) * 4;
            const idx2 = (y * w + x + 1) * 4;
            const gray1 = data[idx1] * 0.299 + data[idx1 + 1] * 0.587 + data[idx1 + 2] * 0.114;
            const gray2 = data[idx2] * 0.299 + data[idx2 + 1] * 0.587 + data[idx2 + 2] * 0.114;
            bits += gray1 < gray2 ? '1' : '0';
          }
        }
        done(bits);
      } catch {
        // Canvas contaminado por CORS
        done(null);
      }
    };
    img.onerror = () => done(null);
    img.src = src;
  });
}

function hashSimilarityPercent(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  if (!len) return 0;
  let same = 0;
  for (let i = 0; i < len; i++) {
    if (a[i] === b[i]) same++;
  }
  return Math.round((same / len) * 100);
}

/**
 * Busca candidatas combinando Google Books, Open Library e Mercado Livre,
 * deduplica por URL de capa e ranqueia por semelhança visual com a foto do usuário (quando CORS permitir).
 */
export async function searchCoverCandidatesWithSimilarity(
  query: string,
  userCoverDataUrl?: string,
  isbn?: string
): Promise<CoverCandidate[]> {
  const cleanQ = (query || '').trim();
  const cleanCode = isbn ? cleanIsbn(isbn) : '';
  const searchTerm = cleanCode || cleanQ;
  if (!searchTerm) return [];

  const [generalResults, mlResults] = await Promise.all([
    searchBooksByQuery(searchTerm),
    searchMercadoLivreCandidates(searchTerm, 8),
  ]);

  const combined: IsbnLookupResult[] = [...generalResults, ...mlResults];
  const seenUrls = new Set<string>();
  const unique: IsbnLookupResult[] = [];
  for (const item of combined) {
    if (!item.coverUrl) continue;
    const key = item.coverUrl.toLowerCase();
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    unique.push(item);
  }

  if (!userCoverDataUrl) {
    return unique;
  }

  const userHash = await computeImageDHash(userCoverDataUrl);
  if (!userHash) {
    return unique;
  }

  const scored = await Promise.all(
    unique.map(async (item): Promise<CoverCandidate> => {
      if (!item.coverUrl) return item;
      const candHash = await computeImageDHash(item.coverUrl);
      if (!candHash) return item;
      return {
        ...item,
        similarityScore: hashSimilarityPercent(userHash, candHash),
      };
    })
  );

  // Ordena colocando as com maior pontuação visual primeiro (mantendo as sem CORS ao final)
  scored.sort((a, b) => {
    const sa = typeof a.similarityScore === 'number' ? a.similarityScore : -1;
    const sb = typeof b.similarityScore === 'number' ? b.similarityScore : -1;
    return sb - sa;
  });

  return scored;
}
