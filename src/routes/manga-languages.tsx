import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { searchManga } from "@/lib/manga.functions";
import type { MangaSummary } from "@/lib/manga.functions";
import { PosterCard, PosterSkeleton } from "@/components/MediaCards";

export type MangaLang = "pt" | "en" | "other";

function getMangaLanguage(manga: MangaSummary): MangaLang {
  const lang = manga.originalLanguage;
  if (lang === "pt-br" || lang === "pt") return "pt";
  if (lang === "en") return "en";
  return "other";
}

export function MangaLanguages() {
  const fetchManga = useServerFn(searchManga);

  const { data: allManga, isLoading, isError } = useQuery({
    queryKey: ["manga-all"],
    queryFn: () => fetchManga({ data: { query: "", offset: 0, limit: 100, ratings: ["safe"] } }),
    staleTime: 600_000,
  });

  const portuguese = (allManga?.items ?? []).filter((m) => getMangaLanguage(m) === "pt");
  const english = (allManga?.items ?? []).filter((m) => getMangaLanguage(m) === "en");
  const other = (allManga?.items ?? []).filter((m) => getMangaLanguage(m) === "other");

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-6">Mangás por Idioma</h1>

        <div className="grid grid-cols-2 gap-6 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-white mb-4">Português</h2>
            <p className="text-white/60 mb-4">Total: {portuguese.length} mangás</p>
            <div className="grid grid-cols-2 gap-3">
              {portuguese.slice(0, 10).map((m) => (
                <PosterCard
                  key={m.id}
                  kind="manga"
                  id={m.id}
                  title={m.title}
                  cover={m.cover}
                  subtitle={[m.authors[0] || "", m.year || ""].filter(Boolean).join(" · ")}
                />
              ))}
            </div>
            {portuguese.length > 10 && (
              <p className="mt-2 text-sm text-white/60">
                Mostrando 10 de {portuguese.length} mangás
              </p>
            )}
          </div>

          <div>
            <h2 className="text-2xl font-bold text-white mb-4">Inglês</h2>
            <p className="text-white/60 mb-4">Total: {english.length} mangás</p>
            <div className="grid grid-cols-2 gap-3">
              {english.slice(0, 10).map((m) => (
                <PosterCard
                  key={m.id}
                  kind="manga"
                  id={m.id}
                  title={m.title}
                  cover={m.cover}
                  subtitle={[m.authors[0] || "", m.year || ""].filter(Boolean).join(" · ")}
                />
              ))}
            </div>
            {english.length > 10 && (
              <p className="mt-2 text-sm text-white/60">
                Mostrando 10 de {english.length} mangás
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-8">
          <div>
            <h3 className="text-xl font-bold text-white mb-4">Outros Idiomas</h3>
            <p className="text-white/60 mb-4">Total: {other.length} mangás</p>
            <div className="grid grid-cols-2 gap-2">
              {other.slice(0, 8).map((m) => (
                <PosterCard
                  key={m.id}
                  kind="manga"
                  id={m.id}
                  title={m.title}
                  cover={m.cover}
                  subtitle={[m.authors[0] || "", m.year || ""].filter(Boolean).join(" · ")}
                />
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xl font-bold text-white mb-4">Informações</h3>
            <p className="text-white/60 mb-4">
              <strong>Critério de divisão:</strong> Idioma original ({portuguese.length} PT, {english.length} EN)
            </p>
            <p className="text-white/60 mb-4">
              <strong>Data de lançamento preview:</strong> Ano de publicação informado
            </p>
            <p className="text-white/60">
              <strong>Observação:</strong> Mangás sem idioma definido ou em outros idiomas aparecem em "Outros". Use os filtros do site para refinar por gênero ou autor.
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 mt-8">
        <p className="text-white/60 text-sm">
          Dados da MangaDex API. Idioma original baseado no campo originalLanguage. Ano de publicação como preview de lançamento.
        </p>
      </div>
    </div>
  );
}