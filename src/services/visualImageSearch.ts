import {
  searchBooksByQuery,
  searchMercadoLivreCandidates,
  lookupBookByIsbn,
} from './isbnLookup';

export interface VisualMatchCandidate {
  id: string;
  title: string;
  author?: string;
  publisher?: string;
  year?: number;
  pages?: number;
  isbn?: string;
  coverUrl: string;
  source: string;
  structuralScore: number | null; // 0..100 (dHash)
  colorScore: number | null;      // 0..100 (histograma RGB)
  similarityScore: number | null; // 0..100 (média ponderada)
}

export interface VisualSearchOptions {
  /** Termo opcional para coletar um conjunto inicial de capas da internet (título/autor/ISBN) */
  seedQuery?: string;
  /** ISBN opcional para buscar capas candidatas antes da comparação visual */
  seedIsbn?: string;
  /** Lista opcional de URLs de capa já conhecidas para comparar diretamente */
  candidateUrls?: string[];
  /** Foto capturada/recortada pela câmera usada como miniatura quando não houver imagem na busca */
  cameraCoverUrl?: string;
  /** Se true, retorna um card de fallback com a foto da câmera quando zero candidatos forem encontrados */
  includeCameraFallbackMatch?: boolean;
  /** Endpoint opcional de backend/proxy que chama Google Cloud Vision Web Detection (busca reversa pura) */
  visionProxyUrl?: string;
  /** Timeout por imagem em ms */
  timeoutMs?: number;
}

interface ImageSignature {
  dHash: string;
  colorHist: number[];
}

const DEFAULT_IMG_TIMEOUT_MS = 3500;

/**
 * Carrega uma imagem em um Canvas (respeitando CORS) e extrai:
 * - dHash 64-bit (estrutura/contraste)
 * - Histograma RGB normalizado de 48 bins (paleta de cores da capa)
 */
async function extractImageSignature(
  src: string,
  timeoutMs = DEFAULT_IMG_TIMEOUT_MS
): Promise<ImageSignature | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const done = (sig: ImageSignature | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(sig);
    };

    const timer = window.setTimeout(() => done(null), timeoutMs);

    img.onload = () => {
      try {
        // 1) dHash 9x8 -> 64 bits
        const dCanvas = document.createElement('canvas');
        dCanvas.width = 9;
        dCanvas.height = 8;
        const dCtx = dCanvas.getContext('2d');
        if (!dCtx) {
          done(null);
          return;
        }
        dCtx.drawImage(img, 0, 0, 9, 8);
        const dData = dCtx.getImageData(0, 0, 9, 8).data;
        let dHash = '';
        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 8; x++) {
            const i1 = (y * 9 + x) * 4;
            const i2 = (y * 9 + x + 1) * 4;
            const g1 = dData[i1] * 0.299 + dData[i1 + 1] * 0.587 + dData[i1 + 2] * 0.114;
            const g2 = dData[i2] * 0.299 + dData[i2 + 1] * 0.587 + dData[i2 + 2] * 0.114;
            dHash += g1 < g2 ? '1' : '0';
          }
        }

        // 2) Histograma de cores 32x32 (16 bins por canal R, G, B = 48 valores)
        const cCanvas = document.createElement('canvas');
        cCanvas.width = 32;
        cCanvas.height = 32;
        const cCtx = cCanvas.getContext('2d');
        if (!cCtx) {
          done(null);
          return;
        }
        cCtx.drawImage(img, 0, 0, 32, 32);
        const cData = cCtx.getImageData(0, 0, 32, 32).data;
        const bins = 16;
        const hist = new Array<number>(bins * 3).fill(0);
        const totalPixels = 32 * 32;

        for (let i = 0; i < cData.length; i += 4) {
          const rBin = Math.min(bins - 1, Math.floor(cData[i] / 16));
          const gBin = Math.min(bins - 1, Math.floor(cData[i + 1] / 16));
          const bBin = Math.min(bins - 1, Math.floor(cData[i + 2] / 16));
          hist[rBin] += 1;
          hist[bins + gBin] += 1;
          hist[bins * 2 + bBin] += 1;
        }

        for (let i = 0; i < hist.length; i++) {
          hist[i] = hist[i] / totalPixels;
        }

        done({ dHash, colorHist: hist });
      } catch {
        // Bloqueio de CORS no canvas
        done(null);
      }
    };

    img.onerror = () => done(null);
    img.src = src;
  });
}

function compareDHash(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  if (!len) return 0;
  let same = 0;
  for (let i = 0; i < len; i++) {
    if (a[i] === b[i]) same++;
  }
  return Math.round((same / len) * 100);
}

function compareColorHistogram(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (!len) return 0;
  // Interseção de histogramas (0..3, pois soma de cada canal = 1)
  let intersection = 0;
  for (let i = 0; i < len; i++) {
    intersection += Math.min(a[i], b[i]);
  }
  return Math.min(100, Math.round((intersection / 3) * 100));
}

/**
 * Calcula o score híbrido (60% estrutura dHash + 40% cor/paleta).
 */
function combineSimilarity(
  sigA: ImageSignature,
  sigB: ImageSignature
): { structuralScore: number; colorScore: number; similarityScore: number } {
  const structuralScore = compareDHash(sigA.dHash, sigB.dHash);
  const colorScore = compareColorHistogram(sigA.colorHist, sigB.colorHist);
  const similarityScore = Math.round(structuralScore * 0.6 + colorScore * 0.4);
  return { structuralScore, colorScore, similarityScore };
}

/**
 * Se o usuário configurar um proxy de Google Cloud Vision (Web Detection),
 * envia apenas o base64 da imagem para obter URLs visualmente semelhantes na web.
 */
async function fetchFromVisionProxy(
  proxyUrl: string,
  userImageDataUrl: string
): Promise<Array<{ url: string; title?: string; source?: string }>> {
  try {
    const res = await fetch(proxyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: userImageDataUrl }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data?.matches) ? data.matches : [];
    return list
      .filter((m: { url?: string }) => typeof m?.url === 'string' && m.url.startsWith('http'))
      .map((m: { url: string; title?: string; source?: string }) => ({
        url: m.url,
        title: m.title || 'Correspondência visual',
        source: m.source || 'Google Vision',
      }));
  } catch {
    return [];
  }
}

/**
 * Compara a imagem capturada/recortada pelo usuário contra um conjunto de imagens da internet
 * (via proxy de busca reversa OU lista de URLs/seedQuery) e retorna ordenado por semelhança visual.
 */
export async function compareImageOnlyOnWeb(
  userImageDataUrl: string,
  options: VisualSearchOptions = {}
): Promise<VisualMatchCandidate[]> {
  const {
    seedQuery,
    seedIsbn,
    candidateUrls = [],
    cameraCoverUrl,
    includeCameraFallbackMatch = false,
    visionProxyUrl,
    timeoutMs = DEFAULT_IMG_TIMEOUT_MS,
  } = options;

  const userSig = await extractImageSignature(userImageDataUrl, timeoutMs);
  const rawEntries: Array<{
    url: string;
    title: string;
    author?: string;
    publisher?: string;
    year?: number;
    pages?: number;
    isbn?: string;
    source: string;
  }> = [];

  if (visionProxyUrl) {
    const visionHits = await fetchFromVisionProxy(visionProxyUrl, userImageDataUrl);
    for (const hit of visionHits) {
      rawEntries.push({
        url: hit.url,
        title: hit.title || 'Capa semelhante',
        source: hit.source || 'Google Vision',
      });
    }
  }

  for (const url of candidateUrls) {
    const trimmed = url.trim();
    if (!trimmed) continue;
    rawEntries.push({
      url: trimmed,
      title: 'Capa candidata',
      source: 'URL informada',
    });
  }

  // Coleta candidatas da web quando seedQuery ou seedIsbn forem fornecidos (e não há proxy)
  if (!visionProxyUrl && (seedQuery?.trim() || seedIsbn?.trim())) {
    const cleanQuery = (seedQuery || '').trim();
    const cleanIsbn = (seedIsbn || '').trim();
    const [isbnHit, textHits, mlHits] = await Promise.all([
      cleanIsbn ? lookupBookByIsbn(cleanIsbn) : Promise.resolve(null),
      cleanQuery ? searchBooksByQuery(cleanQuery) : Promise.resolve([]),
      searchMercadoLivreCandidates(cleanIsbn || cleanQuery, 8),
    ]);
    const combined = [
      ...(isbnHit ? [isbnHit] : []),
      ...textHits,
      ...mlHits,
    ];
    for (const item of combined) {
      if (!item.coverUrl) continue;
      rawEntries.push({
        url: item.coverUrl,
        title: item.title || 'Capa candidata',
        author: item.author,
        publisher: item.publisher,
        year: item.year,
        pages: item.pages,
        isbn: item.isbn,
        source: item.source || 'Web',
      });
    }
  }

  // Deduplica por URL
  const seen = new Set<string>();
  const unique = rawEntries.filter((entry) => {
    const k = entry.url.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const scored = await Promise.all(
    unique.map(async (entry, idx): Promise<VisualMatchCandidate> => {
      let structuralScore: number | null = null;
      let colorScore: number | null = null;
      let similarityScore: number | null = null;

      if (userSig) {
        const candSig = await extractImageSignature(entry.url, timeoutMs);
        if (candSig) {
          const combined = combineSimilarity(userSig, candSig);
          structuralScore = combined.structuralScore;
          colorScore = combined.colorScore;
          similarityScore = combined.similarityScore;
        }
      }

      return {
        id: `${idx}-${entry.url.slice(-16)}`,
        title: entry.title,
        author: entry.author,
        publisher: entry.publisher,
        year: entry.year,
        pages: entry.pages,
        isbn: entry.isbn,
        coverUrl: entry.url,
        source: entry.source,
        structuralScore,
        colorScore,
        similarityScore,
      };
    })
  );

  scored.sort((a, b) => {
    const sa = typeof a.similarityScore === 'number' ? a.similarityScore : -1;
    const sb = typeof b.similarityScore === 'number' ? b.similarityScore : -1;
    return sb - sa;
  });

  if (scored.length === 0 && includeCameraFallbackMatch && cameraCoverUrl) {
    return [
      {
        id: 'camera-fallback',
        title: 'Capa capturada pela câmera',
        coverUrl: cameraCoverUrl,
        source: 'Câmera local',
        structuralScore: null,
        colorScore: null,
        similarityScore: null,
      },
    ];
  }

  return scored.map((item) =>
    item.coverUrl ? item : { ...item, coverUrl: cameraCoverUrl || '' }
  );
}

/**
 * Gera URL para abrir a busca de capa manualmente no Google Imagens em nova aba
 * (útil quando não há proxy de busca reversa configurado no navegador).
 */
export function buildGoogleImagesSearchUrl(query: string): string {
  const q = `${query.trim()} capa livro`.trim();
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`;
}

export interface ImageOnlySearchResult {
  candidates: VisualMatchCandidate[];
  usedVisionProxy: boolean;
  usedFallbackQuery: boolean;
  googleImagesUrl: string;
}

/**
 * Fluxo dedicado para "buscar apenas pela imagem":
 * 1) Tenta proxy de busca reversa visual (Google Cloud Vision / backend), se configurado.
 * 2) Se não houver proxy ou vier vazio, coleta capas candidatas via seedIsbn/seedQuery
 *    (ou consulta genérica de livros caso nada tenha sido informado) e ranqueia por dHash + cor.
 * 3) Garante que o chamador receba sempre a URL do Google Imagens para conferência manual
 *    e, se solicitado, a foto da câmera como miniatura de fallback.
 */
export async function searchByImageOnly(
  userImageDataUrl: string,
  options: VisualSearchOptions = {}
): Promise<ImageOnlySearchResult> {
  const googleImagesUrl = buildGoogleImagesSearchUrl(options.seedQuery || 'capa livro');
  const hasProxy = Boolean(options.visionProxyUrl && options.visionProxyUrl.trim());

  let candidates = await compareImageOnlyOnWeb(userImageDataUrl, options);
  let usedFallbackQuery = false;

  if (candidates.length === 0 && !hasProxy && !options.candidateUrls?.length) {
    usedFallbackQuery = true;
    candidates = await compareImageOnlyOnWeb(userImageDataUrl, {
      ...options,
      seedQuery: options.seedQuery?.trim() || 'livro capa',
    });
  }

  return {
    candidates,
    usedVisionProxy: hasProxy,
    usedFallbackQuery,
    googleImagesUrl,
  };
}
