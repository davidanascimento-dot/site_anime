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
  /** Todos os IDs de capítulos equivalentes (mesmo número, scans diferentes). */
  sourceIds: string[];
};

const PORTUGUESE = new Set(["pt-br", "pt"]);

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
 * páginas > link externo, pt-br > pt e, por fim, o que tem título.
 */
function preferenceScore(item: ChapterItem): number {
  let score = 0;
  if (item.pages > 0) score += 8;
  if (item.language === "pt-br") score += 4;
  else if (item.language === "pt") score += 2;
  if (item.externalUrl) score += 1;
  if (item.title?.trim()) score += 1;
  return score;
}

function uniqueSourceIds(item: ChapterItem): string[] {
  return [...new Set([...(item.sourceIds ?? []), item.id])];
}

/**
 * Normaliza um feed de capítulos:
 * - mantém apenas português (Brasil e Portugal);
 * - descarta capítulos sem páginas e sem link externo;
 * - junta scans duplicadas do mesmo capítulo preservando TODOS os IDs;
 * - ordena numericamente, sem renumerar nem perder decimais.
 */
export function portugueseChapters(items: ChapterItem[]): ChapterItem[] {
  const unique = new Map<string, ChapterItem>();

  for (const item of items) {
    if (!PORTUGUESE.has(item.language)) continue;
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

  return [...unique.values()].sort((a, b) => {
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
