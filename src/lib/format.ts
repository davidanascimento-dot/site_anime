import { formatDistanceToNowStrict } from "date-fns";
import { ptBR } from "date-fns/locale";

export function timeAgo(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistanceToNowStrict(date, { addSuffix: true, locale: ptBR });
}

export function isPortuguese(language: string): boolean {
  return language === "pt-br" || language === "pt";
}

/** Selo curto de idioma; português não precisa de selo. */
export function languageBadge(language: string): string | null {
  if (isPortuguese(language)) return null;
  if (language === "en") return "EN";
  if (language === "es" || language === "es-la") return "ES";
  return language.toUpperCase();
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function chapterNumber(value: string | null | undefined): string {
  return value?.trim() ? value : "?";
}

/** Remove marcações comuns das sinopses (links, HTML e separadores). */
export function cleanDescription(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/^[-*_]{3,}$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Estima quando o próximo capítulo pode sair com base no intervalo médio
 * entre os últimos capítulos lançados. Retorna dias aproximados ou null
 * se não houver dados suficientes.
 */
export function estimateNextChapterDate(chapters: Array<{ publishedAt: string | null } | undefined>): {
  daysAhead: number;
  estimatedDate: string;
} | null {
  const dates = chapters
    .map((c) => (c?.publishedAt ? new Date(c.publishedAt).getTime() : null))
    .filter((d): d is number => d !== null)
    .sort((a, b) => b - a);

  if (dates.length < 2) return null;

  // Calcula intervalos entre capítulos consecutivos (mais recente primeiro)
  const intervals: number[] = [];
  for (let i = 0; i < dates.length - 1; i++) {
    const d1 = dates[i];
    const d2 = dates[i + 1];
    if (d1 === undefined || d2 === undefined) continue;
    const diffDays = (d1 - d2) / (1000 * 60 * 60 * 24);
    if (diffDays > 0 && diffDays < 365) intervals.push(diffDays);
  }

  if (intervals.length === 0) return null;

  const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const d0 = dates[0];
  if (d0 === undefined) return null;
  const lastDate = new Date(d0);
  const estimated = new Date(lastDate.getTime() + avgInterval * 1000 * 60 * 60 * 24);
  const daysAhead = Math.ceil((estimated.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

  if (daysAhead <= 0) {
    return { daysAhead: 0, estimatedDate: "pode sair a qualquer momento" };
  }

  return {
    daysAhead,
    estimatedDate: estimated.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    }),
  };
}
