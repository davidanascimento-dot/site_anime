export type ChapterItem = {
  id: string;
  chapter: string | null;
  volume: string | null;
  title: string | null;
  language: string;
  pages: number;
  publishedAt: string;
  externalUrl: string | null;
  group: string | null;
  /** Todos os IDs de capítulos equivalentes (mesmo número, scans/idiomas diferentes). */
  sourceIds: string[];
};

const PORTUGUESE = new Set(["pt-br", "pt"]);

/**
 * Peso por idioma quando o MESMO capítulo existe em vários idiomas.
 * Português tem prioridade; espanhol e inglês servem de reserva para
 * preencher buracos quando o capítulo não existe em PT.
 */
const LANGUAGE_WEIGHT: Record<string, number> = {
  "pt-br": 6,
  pt: 5,
  "es-la": 4,
  es: 3,
  en: 2,
};

export function languageWeight(language: string): number {
  return LANGUAGE_WEIGHT[language] ?? 1;
}

export function isPortuguese(language: string): boolean {
  return PORTUGUESE.has(language);
}

/** Normaliza "01" -> "1" e mantém decimais ("1.50" -> "1.5"). */
export function chapterNumberKey(value: string | null | undefined): string {
  const text = value?.trim();
  if (!text) return "";
  const number = Number(text);
  return Number.isFinite(number) ? String(number) : text;
}

function chapterKey(item: ChapterItem): string {
  const number = chapterNumberKey(item.chapter);
  if (number) return `chapter:${number}`;
  return `special:${item.volume ?? ""}:${item.title?.trim() || item.id}`;
}

/**
 * Prefere o capítulo realmente legível no app:
 * páginas > link externo e, entre idiomas, português > espanhol > inglês.
 * Um capítulo legível em inglês vale mais que um link externo só em português.
 */
function preferenceScore(item: ChapterItem): number {
  let score = 0;
  if (item.pages > 0) score += 10;
  score += languageWeight(item.language);
  if (item.externalUrl) score += 1;
  if (item.title?.trim()) score += 1;
  return score;
}

function uniqueSourceIds(item: ChapterItem): string[] {
  return [...new Set([...(item.sourceIds ?? []), item.id])];
}

function sortChapters(items: ChapterItem[]): ChapterItem[] {
  return [...items].sort((a, b) => {
    const byChapter = (a.chapter ?? "").localeCompare(b.chapter ?? "", "pt-BR", {
      numeric: true,
    });
    if (byChapter !== 0) return byChapter;
    const byVolume = (a.volume ?? "").localeCompare(b.volume ?? "", "pt-BR", {
      numeric: true,
    });
    if (byVolume !== 0) return byVolume;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Normaliza e mescla feeds de capítulos de várias fontes/idiomas:
 * - descarta capítulos sem páginas e sem link externo;
 * - junta duplicatas do mesmo número preservando TODOS os IDs;
 * - prefere PT-BR > PT > ES > EN, mas um capítulo legível vence um link externo;
 * - ordena numericamente, sem renumerar nem perder decimais.
 */
export function mergeChapterSources(
  items: ChapterItem[],
  options: { languages?: ReadonlySet<string> } = {},
): ChapterItem[] {
  const allowed = options.languages;
  const unique = new Map<string, ChapterItem>();

  for (const item of items) {
    if (allowed && !allowed.has(item.language)) continue;
    if (item.pages <= 0 && !item.externalUrl) continue;

    const key = chapterKey(item);
    const existing = unique.get(key);

    if (!existing) {
      unique.set(key, { ...item, sourceIds: uniqueSourceIds(item) });
      continue;
    }

    const winner = preferenceScore(item) > preferenceScore(existing) ? item : existing;
    const sourceIds = [...new Set([...uniqueSourceIds(existing), ...uniqueSourceIds(item)])];

    unique.set(key, { ...winner, sourceIds });
  }

  return sortChapters([...unique.values()]);
}

/**
 * Mantém apenas português (Brasil e Portugal). Usado por telas/testes que
 * querem exclusivamente o catálogo em PT.
 */
export function portugueseChapters(items: ChapterItem[]): ChapterItem[] {
  return mergeChapterSources(items, { languages: PORTUGUESE });
}

export type ChapterGap = { from: string; to: string };

export type ChapterCoverage = {
  min: number | null;
  max: number | null;
  present: number;
  expected: number;
  /** 0 a 1; 1 significa numeração completa entre o primeiro e o último capítulo. */
  ratio: number;
};

/** Mede o quanto a numeração está completa (ex.: 397 de ~1200 capítulos). */
export function chapterCoverage(items: ChapterItem[]): ChapterCoverage {
  const numbers = items
    .map((item) => Number(item.chapter))
    .filter((value) => Number.isFinite(value) && value >= 0);

  if (!numbers.length) {
    return { min: null, max: null, present: 0, expected: 0, ratio: 1 };
  }

  const min = Math.floor(Math.min(...numbers));
  const max = Math.ceil(Math.max(...numbers));
  const present = new Set(numbers.map((value) => Math.floor(value))).size;
  const expected = max - min + 1;
  return {
    min,
    max,
    present,
    expected,
    ratio: expected > 0 ? Math.min(1, present / expected) : 1,
  };
}

/**
 * Detecta buracos na numeração (ex.: 203 -> 214) para avisar o usuário em vez
 * de simplesmente pular capítulos silenciosamente. Só vale a pena avisar quando
 * a maior parte da numeração está presente; obras com numeração esparsa não
 * geram alertas falsos.
 */
export function findChapterGaps(items: ChapterItem[]): ChapterGap[] {
  const numbers = items
    .map((item) => Number(item.chapter))
    .filter((value) => Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b);

  if (numbers.length < 5) return [];

  const min = Math.floor(numbers[0]!);
  const max = Math.ceil(numbers[numbers.length - 1]!);
  const expected = max - min + 1;
  if (expected <= 0) return [];

  const present = new Set(numbers.map((value) => Math.floor(value)));
  if (present.size / expected < 0.5) return [];

  const missing: number[] = [];
  for (let value = min; value <= max; value++) {
    if (!present.has(value)) missing.push(value);
  }
  if (!missing.length) return [];

  const ranges: ChapterGap[] = [];
  let start = missing[0]!;
  let end = start;
  for (const value of missing.slice(1)) {
    if (value === end + 1) {
      end = value;
      continue;
    }
    ranges.push({ from: String(start), to: String(end) });
    start = value;
    end = value;
  }
  ranges.push({ from: String(start), to: String(end) });
  return ranges;
}
