export interface IsbnBookMetadata {
  title?: string;
  subtitle?: string;
  author?: string;
  publisher?: string;
  year?: number;
  pages?: number;
  coverUrl?: string;
  categories?: string[];
}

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
      }
    >;
    const entry = data[`ISBN:${normalized}`];
    if (!entry) return null;

    const yearMatch = entry.publish_date?.match(/\d{4}/);
    return {
      title: entry.title,
      subtitle: entry.subtitle,
      author: entry.authors?.map((a) => a.name).filter(Boolean).join(', ') || undefined,
      publisher: entry.publishers?.[0]?.name,
      year: yearMatch ? Number(yearMatch[0]) : undefined,
      pages: entry.number_of_pages,
      coverUrl: entry.cover?.large || entry.cover?.medium,
      categories: entry.subjects?.map((s) => s.name).filter((x): x is string => Boolean(x)),
    };
  } catch {
    return null;
  }
};
