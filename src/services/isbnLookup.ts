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

export const normalizeIsbn = (raw: string): string => {
  const cleaned = raw.replace(/[^0-9Xx]/g, '').toUpperCase();
  return cleaned.length === 10 || cleaned.length === 13 ? cleaned : '';
};

export const lookupIsbnMetadata = async (isbn: string): Promise<IsbnBookMetadata | null> => {
  const normalized = normalizeIsbn(isbn);
  if (!normalized) return null;

  try {
    const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(normalized)}&jscmd=data&format=json`;
    const response = await fetch(url);
    if (!response.ok) return null;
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
    if (!entry) return null;

    const yearMatch = entry.publish_date?.match(/\d{4}/);
    const categories = entry.subjects?.map((s) => s.name).filter((x): x is string => Boolean(x));
    const synopsis =
      typeof entry.notes === 'string'
        ? entry.notes
        : entry.notes?.value;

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
  } catch {
    return null;
  }
};

export const lookupBookByIsbn = lookupIsbnMetadata;

export const searchBooksByQuery = async (query: string): Promise<IsbnBookMetadata[]> => {
  const q = query.trim();
  if (!q) return [];

  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=10`;
    const response = await fetch(url);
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
