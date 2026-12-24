export interface BookMetadata {
  title?: string;
  authors?: string[];
  isbn?: string;
  publisher?: string;
  publishedYear?: string;
  pageCount?: number;
  category?: string;
  summary?: string;
  coverUrl?: string;
}

/**
 * Limpa um código ISBN/código de barras deixando apenas dígitos e X.
 */
export function cleanIsbn(raw: string): string {
  return raw.replace(/[^0-9Xx]/g, '').toUpperCase();
}

/**
 * Converte um ISBN-13 (iniciando em 978) para o formato ISBN-10 equivalente.
 */
export function convertIsbn13To10(isbn13: string): string | null {
  const clean = cleanIsbn(isbn13);
  if (clean.length !== 13 || !clean.startsWith('978')) return null;
  const core = clean.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(core[i], 10) * (10 - i);
  }
  const check = (11 - (sum % 11)) % 11;
  const checkStr = check === 10 ? 'X' : String(check);
  return core + checkStr;
}

/**
 * Converte um ISBN-10 para o formato ISBN-13 equivalente (com prefixo 978).
 */
export function convertIsbn10To13(isbn10: string): string | null {
  const clean = cleanIsbn(isbn10);
  if (clean.length !== 10) return null;
  const core = '978' + clean.slice(0, 9);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = parseInt(core[i], 10);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return core + String(check);
}

/**
 * Busca metadados de um livro pelo ISBN (aceita tanto ISBN-10 quanto ISBN-13).
 * Utiliza BrasilAPI (CBL), Google Books API (com suporte a ISBN-10/13 e busca genérica) e Open Library API.
 */
export async function lookupBookByIsbn(rawIsbn: string): Promise<BookMetadata | null> {
  const code = cleanIsbn(rawIsbn);
  if (!code || (code.length !== 10 && code.length !== 13)) return null;

  let isbn13 = code.length === 13 ? code : convertIsbn10To13(code);
  let isbn10 = code.length === 10 ? code : convertIsbn13To10(code);

  const candidateCodes = Array.from(
    new Set([code, isbn13, isbn10].filter(Boolean) as string[])
  );

  // 1. Tenta BrasilAPI (Câmara Brasileira do Livro e catálogo nacional)
  for (const c of candidateCodes) {
    try {
      const res = await fetch(`https://brasilapi.com.br/api/isbn/v1/${c}`);
      if (res.ok) {
        const data = await res.json();
        if (data && (data.title || data.authors)) {
          return {
            title: data.title,
            authors: Array.isArray(data.authors) ? data.authors : data.authors ? [data.authors] : [],
            isbn: code,
            publisher: data.publisher,
            publishedYear: data.year ? String(data.year) : undefined,
            pageCount: data.page_count,
            category: data.subjects?.[0],
            summary: data.synopsis || '',
            coverUrl: data.cover_url,
          };
        }
      }
    } catch {
      // Avança para o próximo serviço
    }
  }

  // 2. Tenta Google Books API (parâmetro isbn e busca geral de termo)
  const googleQueries = [
    ...candidateCodes.map((c) => `isbn:${c}`),
    ...candidateCodes,
  ];

  for (const query of googleQueries) {
    try {
      const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          const info = data.items[0].volumeInfo;
          const cover =
            info.imageLinks?.thumbnail?.replace('http://', 'https://') ||
            info.imageLinks?.smallThumbnail?.replace('http://', 'https://');

          return {
            title: info.title,
            authors: info.authors || [],
            isbn: code,
            publisher: info.publisher,
            publishedYear: info.publishedDate ? String(info.publishedDate).slice(0, 4) : undefined,
            pageCount: info.pageCount,
            category: info.categories?.[0],
            summary: info.description || '',
            coverUrl: cover,
          };
        }
      }
    } catch {
      // Avança
    }
  }

  // 3. Tenta Open Library API (bibkeys com ISBN-13 e ISBN-10)
  try {
    const bibkeys = candidateCodes.map((c) => `ISBN:${c}`).join(',');
    const res = await fetch(
      `https://openlibrary.org/api/books?bibkeys=${bibkeys}&format=json&jscmd=data`
    );
    if (res.ok) {
      const data = await res.json();
      for (const c of candidateCodes) {
        const entry = data[`ISBN:${c}`];
        if (entry && entry.title) {
          return {
            title: entry.title,
            authors: entry.authors?.map((a: { name: string }) => a.name) || [],
            isbn: code,
            publisher: entry.publishers?.[0]?.name,
            publishedYear: entry.publish_date ? String(entry.publish_date).slice(-4) : undefined,
            pageCount: entry.number_of_pages,
            category: entry.subjects?.[0]?.name,
            summary:
              typeof entry.excerpts?.[0]?.text === 'string'
                ? entry.excerpts[0].text
                : '',
            coverUrl: entry.cover?.medium || entry.cover?.large || entry.cover?.small,
          };
        }
      }
    }
  } catch {
    // Avança
  }

  // 4. Fallback final: Open Library Search API
  try {
    const res = await fetch(`https://openlibrary.org/search.json?q=${code}`);
    if (res.ok) {
      const data = await res.json();
      if (data.docs && data.docs.length > 0) {
        const doc = data.docs[0];
        const cover = doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : undefined;

        return {
          title: doc.title,
          authors: doc.author_name || [],
          isbn: code,
          publisher: doc.publisher?.[0],
          publishedYear: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
          summary: '',
          coverUrl: cover,
        };
      }
    }
  } catch {
    // Sem resultados
  }

  return null;
}

/**
 * Interpreta o conteúdo de um QR Code: pode ser JSON com dados do livro, URL com ISBN ou apenas um ISBN.
 */
export function parseQrPayload(qrText: string): {
  isbn?: string;
  metadata?: BookMetadata;
  raw: string;
} {
  const trimmed = qrText.trim();

  // Tenta JSON
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      return {
        isbn: parsed.isbn ? cleanIsbn(String(parsed.isbn)) : undefined,
        metadata: {
          title: parsed.title || parsed.titulo,
          authors: Array.isArray(parsed.authors)
            ? parsed.authors
            : parsed.author || parsed.autor
            ? [String(parsed.author || parsed.autor)]
            : undefined,
          isbn: parsed.isbn ? cleanIsbn(String(parsed.isbn)) : undefined,
          publisher: parsed.publisher || parsed.editora,
          summary: parsed.summary || parsed.resumo,
        },
        raw: trimmed,
      };
    } catch {
      // Não é JSON válido
    }
  }

  // Tenta extrair ISBN-13 ou ISBN-10 de texto/URL
  const isbnMatch = trimmed.match(/(?:97[89][-\s]?)?(?:\d[-\s]?){9}[\dXx]/);
  if (isbnMatch) {
    const candidate = cleanIsbn(isbnMatch[0]);
    if (candidate.length === 10 || candidate.length === 13) {
      return { isbn: candidate, raw: trimmed };
    }
  }

  return { raw: trimmed };
}
