import Tesseract from 'tesseract.js';
import { IsbnLookupResult, lookupBookByIsbn, searchBooksByQuery } from './isbnLookup';
import { cleanIsbn } from '../utils/location';

export interface CoverSearchProgress {
  status: string;
  progress: number; // 0 a 100
}

export interface CoverSearchOutput {
  rawText: string;
  detectedIsbn: string | null;
  query: string;
  results: IsbnLookupResult[];
}

/**
 * Tenta extrair um código ISBN-13 ou ISBN-10 válido do texto lido pelo OCR.
 */
export function extractIsbnFromText(rawText: string): string | null {
  if (!rawText) return null;

  // 1) Procura ocorrências precedidas por "ISBN"
  const isbnLabeled = rawText.match(/ISBN(?:[-\s]?1[03])?[:\s]*([0-9Xx][0-9\s\-]{8,16}[0-9Xx])/gi);
  if (isbnLabeled) {
    for (const match of isbnLabeled) {
      const cleaned = cleanIsbn(match.replace(/ISBN(?:[-\s]?1[03])?[:\s]*/i, ''));
      if (cleaned.length === 13 && (cleaned.startsWith('978') || cleaned.startsWith('979'))) {
        return cleaned;
      }
      if (cleaned.length === 10) {
        return cleaned;
      }
    }
  }

  // 2) Procura sequências numéricas isoladas com formato de ISBN-13 (978/979...)
  const isbn13Matches = rawText.match(/(?:97[89][\s\-]?)(?:\d[\s\-]?){9}\d/g);
  if (isbn13Matches) {
    for (const match of isbn13Matches) {
      const cleaned = cleanIsbn(match);
      if (cleaned.length === 13) return cleaned;
    }
  }

  // 3) Procura sequências numéricas no formato de ISBN-10
  const isbn10Matches = rawText.match(/\b(?:\d[\s\-]?){9}[0-9Xx]\b/g);
  if (isbn10Matches) {
    for (const match of isbn10Matches) {
      const cleaned = cleanIsbn(match);
      if (cleaned.length === 10) return cleaned;
    }
  }

  return null;
}

/**
 * Limpa o texto lido pelo OCR para gerar uma consulta de busca por título/autor.
 */
function buildSearchQueryFromOcr(rawText: string): string {
  const stopPhrases = [
    /ISBN(?:[-\s]?1[03])?[:\s]*[0-9Xx\s\-]+/gi,
    /best[- ]?seller/gi,
    /edi[cç][aã]o\s+(revista|ampliada|comemorativa|especial|atualizada)/gi,
    /nova\s+edi[cç][aã]o/gi,
    /pref[aá]cio\s+de/gi,
    /tradu[cç][aã]o\s+de/gi,
    /volume\s+\d+/gi,
    /vol\.?\s*\d+/gi,
  ];

  let cleaned = rawText;
  for (const pattern of stopPhrases) {
    cleaned = cleaned.replace(pattern, ' ');
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.replace(/[^\p{L}\p{N}\s:'"-]/gu, ' ').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 3);

  const uniqueLines: string[] = [];
  for (const line of lines) {
    const normalized = line.toLowerCase();
    if (!uniqueLines.some((u) => u.toLowerCase() === normalized)) {
      uniqueLines.push(line);
    }
    if (uniqueLines.join(' ').length >= 80) break;
  }

  return uniqueLines.join(' ').slice(0, 100).trim();
}

/**
 * Escaneia uma imagem recortada (capa, contracapa ou área do ISBN):
 * 1) Extrai o texto via Tesseract.js (por+eng).
 * 2) Se encontrar um ISBN válido no texto, busca diretamente via lookupBookByIsbn.
 * 3) Caso contrário (ou se o ISBN não retornar resultados), busca por título/autor via searchBooksByQuery.
 */
export async function searchBookByCoverImage(
  imageSource: string | File | Blob,
  onProgress?: (info: CoverSearchProgress) => void,
  cameraFallbackCoverUrl?: string
): Promise<CoverSearchOutput> {
  onProgress?.({ status: 'Inicializando leitor de texto...', progress: 5 });

  const ocrResult = await Tesseract.recognize(imageSource, 'por+eng', {
    logger: (m) => {
      if (onProgress && typeof m.progress === 'number') {
        const pct = Math.min(88, Math.max(5, Math.round(m.progress * 100)));
        const label =
          m.status === 'recognizing text'
            ? 'Lendo texto e ISBN da imagem...'
            : m.status === 'loading language traineddata'
              ? 'Carregando idioma (primeira vez)...'
              : 'Analisando imagem...';
        onProgress({ status: label, progress: pct });
      }
    },
  });

  const rawText = ocrResult?.data?.text || '';
  const detectedIsbn = extractIsbnFromText(rawText);
  const query = buildSearchQueryFromOcr(rawText);

  if (detectedIsbn) {
    onProgress?.({ status: `ISBN ${detectedIsbn} encontrado! Buscando dados...`, progress: 92 });
    const exactMatch = await lookupBookByIsbn(detectedIsbn);
    if (exactMatch) {
      // Se encontrou os dados pelo ISBN mas ainda sem capa, tenta complementar via texto do OCR
      if (!exactMatch.coverUrl && query) {
        onProgress?.({ status: 'Buscando capa pelo texto da imagem...', progress: 96 });
        const ocrMatches = await searchBooksByQuery(query);
        const matchWithCover = ocrMatches.find((m) => Boolean(m.coverUrl));
        if (matchWithCover?.coverUrl) {
          exactMatch.coverUrl = matchWithCover.coverUrl;
        }
      }
      onProgress?.({ status: 'Dados encontrados!', progress: 100 });
      return {
        rawText,
        detectedIsbn,
        query: detectedIsbn,
        results: applyCameraFallbackToResults([exactMatch], cameraFallbackCoverUrl),
      };
    }
  }

  if (!query) {
    onProgress?.({ status: 'Nenhum texto ou ISBN legível encontrado.', progress: 100 });
    const fallbackList = cameraFallbackCoverUrl
      ? applyCameraFallbackToResults(
          [
            {
              isbn: detectedIsbn || '',
              title: 'Capa capturada pela câmera',
              author: '',
              coverUrl: cameraFallbackCoverUrl,
              source: 'Câmera local',
            } as unknown as IsbnLookupResult,
          ],
          cameraFallbackCoverUrl
        )
      : [];
    return { rawText, detectedIsbn, query: '', results: fallbackList };
  }

  onProgress?.({ status: 'Buscando livros correspondentes...', progress: 95 });
  const results = await searchBooksByQuery(query);
  onProgress?.({ status: 'Concluído!', progress: 100 });

  return {
    rawText,
    detectedIsbn,
    query,
    results: applyCameraFallbackToResults(results, cameraFallbackCoverUrl),
  };
}

export interface OcrExtractionOutput {
  rawText: string;
  detectedIsbn: string | null;
  query: string;
}

/**
 * Executa apenas o OCR da imagem recortada e retorna os dados extraídos
 * para confirmação do usuário antes de disparar a busca online.
 */
export async function extractBookDataFromCoverImage(
  imageSource: string | File | Blob,
  onProgress?: (info: CoverSearchProgress) => void
): Promise<OcrExtractionOutput> {
  onProgress?.({ status: 'Inicializando leitor de texto...', progress: 5 });

  const ocrResult = await Tesseract.recognize(imageSource, 'por+eng', {
    logger: (m) => {
      if (onProgress && typeof m.progress === 'number') {
        const pct = Math.min(95, Math.max(5, Math.round(m.progress * 100)));
        const label =
          m.status === 'recognizing text'
            ? 'Lendo texto e ISBN da imagem...'
            : m.status === 'loading language traineddata'
              ? 'Carregando idioma (primeira vez)...'
              : 'Analisando imagem...';
        onProgress({ status: label, progress: pct });
      }
    },
  });

  const rawText = ocrResult?.data?.text || '';
  const detectedIsbn = extractIsbnFromText(rawText);
  const query = buildSearchQueryFromOcr(rawText);

  onProgress?.({ status: 'Leitura concluída!', progress: 100 });
  return { rawText, detectedIsbn, query };
}


/**
 * Garante que resultados sem `coverUrl` recebam a foto capturada/recortada pela câmera
 * como miniatura da capa do livro.
 */
export function applyCameraFallbackToResults<T extends { coverUrl?: string }>(
  results: T[],
  cameraCoverUrl?: string
): T[] {
  const fallback = (cameraCoverUrl || '').trim();
  if (!fallback) return results;
  return results.map((item) =>
    item.coverUrl ? item : { ...item, coverUrl: fallback }
  );
}
