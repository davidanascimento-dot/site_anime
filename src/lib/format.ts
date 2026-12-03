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
