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

const DEFAULT_TIMEOUT_MS = 6000;

async function fetchWithTimeout(url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stripHtmlTags(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim();
}

function toHttps(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/^http:\/\//i, 'https://');
}

function appendSource(current: string, extra: string): string {
  if (!extra) return current;
  if (!current) return extra;
  const parts = current.split(' + ').map((p) => p.trim());
  if (parts.includes(extra)) return current;
  return `${current} + ${extra}`;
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
 * Verifica se o título retornado na busca por texto corresponde ao título buscado.
 */
function titlesMatch(expected: string, candidate: string): boolean {
  const a = normalizeText(expected);
  const b = normalizeText(candidate);
  if (!a || !b) return false;
  if (a === b) return true;
  // Permite subtítulo após ":" ou "-" (ex.: "O Alquimista" vs "O Alquimista: Edição Comemorativa")
  const bMain = normalizeText(candidate.split(/[:–—-]/)[0] || '');
  if (bMain && bMain === a) return true;
  if (b.startsWith(`${a} `) && a.length >= 4) return true;
  return false;
}

/**
 * Verifica se o autor retornado tem ao menos o sobrenome / palavra principal em comum com a dica.
 */
function authorsOverlap(hint: string, candidate: string): boolean {
  const hintTokens = normalizeText(hint)
    .split(' ')
    .filter((t) => t.length >= 3);
  const candNorm = normalizeText(candidate);
  if (hintTokens.length === 0 || !candNorm) return false;
  return hintTokens.some((token) => candNorm.includes(token));
}

/**
 * 1) BrasilAPI (/api/isbn/v1/{isbn}) — consulta bases brasileiras (CBL, Mercado Editorial)
 */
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
      coverUrl: toHttps(data.cover_url),
      synopsis: data.synopsis ? stripHtmlTags(String(data.synopsis)) : undefined,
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
    const res = await fetchWithTimeout(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.items?.[0]?.volumeInfo;
    if (!item || !item.title) return null;

    const yearMatch = String(item.publishedDate || '').match(/\d{4}/);
    const thumb = item.imageLinks?.thumbnail || item.imageLinks?.smallThumbnail;
    const coverUrl = toHttps(thumb)?.replace(/&edge=curl/gi, '');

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
      coverUrl,
      synopsis: item.description ? stripHtmlTags(String(item.description)) : undefined,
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
    const res = await fetchWithTimeout(
      `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(key)}&format=json&jscmd=data`,
      5000
    );
    if (!res.ok) return null;
    const data = await res.json();
    const info = data?.[key];
    if (!info || !info.title) return null;

    let author = extractAuthors(info.authors);

    // Fallback: se o endpoint data não trouxe o nome, tenta /isbn/{isbn}.json
    if (!author) {
      try {
        const isbnRes = await fetchWithTimeout(
          `https://openlibrary.org/isbn/${encodeURIComponent(isbn)}.json`,
          4000
        );
        if (isbnRes.ok) {
          const isbnData = await isbnRes.json();
          if (Array.isArray(isbnData.authors) && isbnData.authors.length > 0) {
            const names = await Promise.all(
              isbnData.authors.map(async (a: { key?: string; name?: string }) => {
                if (a.name) return a.name.trim();
                if (!a.key) return '';
                try {
                  const aRes = await fetchWithTimeout(`https://openlibrary.org${a.key}.json`, 4000);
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
      coverUrl: toHttps(info.cover?.large || info.cover?.medium || info.cover?.small),
      synopsis: undefined,
      source: 'Open Library',
    };
  } catch {
    return null;
  }
}

interface ItunesBookItem {
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  description?: string;
  releaseDate?: string;
  genres?: string[];
}

/**
 * 4) Apple Books / iTunes Search API (CORS aberto, HTTPS, capas em alta resolução 600x600)
 * Usada para complementar autor, capa e sinopse quando as APIs por ISBN retornam dados parciais.
 */
async function lookupAppleBooksByTitle(
  title: string,
  authorHint?: string
): Promise<Partial<IsbnLookupResult> | null> {
  const query = [title, authorHint].filter(Boolean).join(' ').trim();
  if (!query) return null;

  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=ebook&country=BR&limit=5`;
    const res = await fetchWithTimeout(url, 6000);
    if (!res.ok) return null;
    const data = await res.json();
    const results: ItunesBookItem[] = Array.isArray(data?.results) ? data.results : [];
    if (results.length === 0) return null;

    // Prioriza correspondência exata de título e autor para evitar pegar livro errado
    let matched: ItunesBookItem | undefined;
    if (authorHint) {
      matched = results.find(
        (item) =>
          item.trackName &&
          item.artistName &&
          titlesMatch(title, item.trackName) &&
          authorsOverlap(authorHint, item.artistName)
      );
    }
    if (!matched && !authorHint) {
      matched = results.find((item) => item.trackName && titlesMatch(title, item.trackName));
    }
    if (!matched) return null;

    const rawArt = matched.artworkUrl100 || matched.artworkUrl60;
    const coverUrl = toHttps(rawArt)?.replace(/\/\d+x\d+bb(\.\w+)$/i, '/600x600bb$1');
    const yearMatch = String(matched.releaseDate || '').match(/\d{4}/);
    const genre =
      Array.isArray(matched.genres) && matched.genres.length > 0
        ? matched.genres.find((g) => g.toLowerCase() !== 'books' && g.toLowerCase() !== 'livros') ||
          matched.genres[0]
        : undefined;

    return {
      author: matched.artistName ? matched.artistName.trim() : undefined,
      coverUrl,
      synopsis: matched.description ? stripHtmlTags(matched.description) : undefined,
      year: yearMatch ? Number(yearMatch[0]) : undefined,
      genre: genre ? String(genre).trim() : undefined,
      source: 'Apple Books',
    };
  } catch {
    return null;
  }
}

function mergeIntoResult(target: IsbnLookupResult, extra: Partial<IsbnLookupResult>): void {
  let usedExtra = false;

  if (!target.author && extra.author) {
    target.author = extra.author;
    usedExtra = true;
  }
  if (!target.publisher && extra.publisher) {
    target.publisher = extra.publisher;
    usedExtra = true;
  }
  if (!target.year && extra.year) {
    target.year = extra.year;
    usedExtra = true;
  }
  if (!target.pages && extra.pages) {
    target.pages = extra.pages;
    usedExtra = true;
  }
  if (!target.coverUrl && extra.coverUrl) {
    target.coverUrl = extra.coverUrl;
    usedExtra = true;
  }
  if (!target.synopsis && extra.synopsis) {
    target.synopsis = extra.synopsis;
    usedExtra = true;
  }
  if ((!target.genre || target.genre === 'Geral') && extra.genre && extra.genre !== 'Geral') {
    target.genre = extra.genre;
    usedExtra = true;
  }

  if (usedExtra && extra.source) {
    target.source = appendSource(target.source, extra.source);
  }
}

/**
 * Busca em cascata com preenchimento complementar de autor, capa e sinopse:
 * 1. Consulta BrasilAPI e Google Books pelo ISBN (e ISBN-10 equivalente se não encontrar).
 * 2. Se já houver título, mas faltar autor, capa ou sinopse, consulta Apple Books (rápido, CORS aberto, capas 600x600).
 * 3. Se ainda faltar título, autor ou capa, consulta Open Library como fallback (timeout curto).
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

  const runIsbnSource = async (
    current: IsbnLookupResult | null,
    fn: (isbn: string) => Promise<IsbnLookupResult | null>
  ): Promise<IsbnLookupResult | null> => {
    let next = current;
    for (const candidate of candidates) {
      const res = await fn(candidate);
      if (!res) continue;

      if (!next) {
        next = { ...res, isbn: cleaned };
      } else {
        mergeIntoResult(next, res);
      }

      // Evita consultar ISBN-10 na mesma fonte quando o ISBN-13 já trouxe resultado
      break;
    }
    return next;
  };

  // 1) Fontes rápidas por ISBN (BrasilAPI e Google Books)
  bestResult = await runIsbnSource(bestResult, lookupBrasilApi);
  if (!bestResult || !bestResult.author || !bestResult.coverUrl) {
    bestResult = await runIsbnSource(bestResult, lookupGoogleBooks);
  }

  // 2) Se já temos título mas falta autor, capa ou sinopse, complementa via Apple Books (muito rápido)
  if (bestResult && bestResult.title && (!bestResult.author || !bestResult.coverUrl || !bestResult.synopsis)) {
    const appleExtra = await lookupAppleBooksByTitle(bestResult.title, bestResult.author || undefined);
    if (appleExtra) {
      mergeIntoResult(bestResult, appleExtra);
    }
  }

  // 3) Se ainda falta título, autor ou capa, tenta Open Library como fallback
  if (!bestResult || !bestResult.author || !bestResult.coverUrl) {
    bestResult = await runIsbnSource(bestResult, lookupOpenLibrary);
  }

  return bestResult;
}
