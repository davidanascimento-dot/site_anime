import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useState } from "react";
import { searchAnime } from "@/lib/anime.functions";
import { getLatestUpdates, searchManga } from "@/lib/manga.functions";
import { useProgress } from "@/lib/local-store";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import {
  EmptyRow,
  PosterCard,
  PosterSkeleton,
  Row,
  UpdateCard,
  WideProgressCard,
} from "@/components/MediaCards";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tomato — Animes e mangás" },
      {
        name: "description",
        content:
          "Animes e mangás em um só lugar: descubra obras, acompanhe episódios e capítulos e continue de onde parou.",
      },
      { property: "og:title", content: "Tomato — Animes e mangás" },
      {
        property: "og:description",
        content: "Descubra animes e mangás, favorite suas obras e continue de onde parou.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const fetchAnime = useServerFn(searchAnime);
  const fetchManga = useServerFn(searchManga);
  const fetchLatest = useServerFn(getLatestUpdates);
  const progress = useProgress();

  const animeTrending = useQuery({
    queryKey: ["home", "anime", "trending"],
    queryFn: () => fetchAnime({ data: { page: 1, rating: "pg13" } }),
    staleTime: 600_000,
  });

  const animeNew = useQuery({
    queryKey: ["home", "anime", "new"],
    queryFn: () => fetchAnime({ data: { page: 1, rating: "pg13", status: "RELEASING" } }),
    staleTime: 600_000,
  });

  const animeYear = useQuery({
    queryKey: ["home", "anime", "year"],
    queryFn: () => fetchAnime({ data: { page: 1, rating: "pg13", year: new Date().getFullYear() } }),
    staleTime: 600_000,
  });

  const animeComedy = useQuery({
    queryKey: ["home", "anime", "comedy"],
    queryFn: () => fetchAnime({ data: { page: 1, rating: "pg13", genre: "Comedy" } }),
    staleTime: 600_000,
  });

  const animeRomance = useQuery({
    queryKey: ["home", "anime", "romance"],
    queryFn: () => fetchAnime({ data: { page: 1, rating: "pg13", genre: "Romance" } }),
    staleTime: 600_000,
  });

  // Rating states - MangaDex contentRating: safe, suggestive, erotica
  const [ratingFilter, setRatingFilter] = useState<"safe" | "suggestive" | "erotica" | "all">("all");

  const mangaPopular = useQuery({
    queryKey: ["home", "manga", "popular"],
    queryFn: () => fetchManga({ data: { query: "", offset: 0, limit: 18, ratings: ["safe", "suggestive", "erotica"] } }),
    staleTime: 600_000,
  });

  const mangaYouMayLike = useQuery({
    queryKey: ["home", "manga", "like"],
    queryFn: () => fetchManga({ data: { query: "", offset: 18, limit: 18, ratings: ["safe", "suggestive", "erotica"] } }),
    staleTime: 600_000,
  });

  const watching = progress.filter((entry) => entry.kind === "anime");

  const animeTrendingData = animeTrending.data?.items ?? [];
  const mangaPopularData = mangaPopular.data?.items ?? [];

  // Language filter
  const [languageFilter, setLanguageFilter] = useState<"pt" | "en" | "all">("all");

  const getMangaLanguage = (manga: any): "pt" | "en" | "other" => {
    const lang = manga.originalLanguage;
    if (lang === "pt-br" || lang === "pt") return "pt";
    if (lang === "en") return "en";
    return "other";
  };

  const filteredByLanguage = languageFilter === "all"
    ? mangaPopularData
    : languageFilter === "pt"
      ? mangaPopularData.filter((m) => getMangaLanguage(m) === "pt")
      : mangaPopularData.filter((m) => getMangaLanguage(m) === "en");

  // Rating filter - maps MangaDex contentRating to user-friendly labels
  const ratingLabels: Record<string, string> = {
    safe: "Livre",
    suggestive: "Livre e leve",
    erotica: "+16/+18",
    all: "Todos",
  };

  const filteredByRating = ratingFilter === "all"
    ? filteredByLanguage
    : filteredByLanguage.filter((m) => m.contentRating === ratingFilter);

  const totalMangas = filteredByRating.length;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader
        search={{ value: "", onChange: () => {}, onSubmit: () => {}, placeholder: "O que está procurando?" }}
      />

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-2">
        <div className="flex gap-2 rounded-xl bg-white/5 px-4 py-2 mb-6">
          {/* Language filter */}
          <div>
            <button
              onClick={() => setLanguageFilter("all")}
              className={languageFilter === "all"
                ? "flex-1 rounded-full bg-white text-sm font-semibold text-black px-3 py-1.5"
                : "flex-1 rounded-full bg-white/5 text-sm text-foreground/70 hover:bg-white/10 px-3 py-1.5"}
            >
              Todos
            </button>
          </div>
          {/* Rating filter - Four distinct categories */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              onClick={() => setRatingFilter("safe")}
              className={ratingFilter === "safe"
                ? "flex-1 rounded-full bg-white text-xs font-semibold text-black px-2 py-1"
                : "flex-1 rounded-full bg-white/5 text-xs text-foreground/70 hover:bg-white/10 px-2 py-1"}
            >
              Livre
            </button>
            <button
              onClick={() => setRatingFilter("suggestive")}
              className={ratingFilter === "suggestive"
                ? "flex-1 rounded-full bg-white text-xs font-semibold text-black px-2 py-1"
                : "flex-1 rounded-full bg-white/5 text-xs text-foreground/70 hover:bg-white/10 px-2 py-1"}
            >
              Livre e leve
            </button>
            <button
              onClick={() => setRatingFilter("erotica")}
              className={ratingFilter === "erotica"
                ? "flex-1 rounded-full bg-white text-xs font-semibold text-black px-2 py-1"
                : "flex-1 rounded-full bg-white/5 text-xs text-foreground/70 hover:bg-white/10 px-2 py-1"}
            >
              +16/+18
            </button>
            <button
              onClick={() => setRatingFilter("all")}
              className={ratingFilter === "all"
                ? "flex-1 rounded-full bg-white text-xs font-semibold text-black px-2 py-1"
                : "flex-1 rounded-full bg-white/5 text-xs text-foreground/70 hover:bg-white/10 px-2 py-1"}
            >
              Todos
            </button>
          </div>
        </div>

        <main className="space-y-6">
          <Row title="Em alta" action={{ to: "/animes", label: "Ver tudo" }}>
            {animeTrending.isLoading ? <PosterSkeleton count={6} /> : null}
            {(animeTrendingData ?? []).slice(0, 12).map((anime, index) => (
              <PosterCard
                key={String(anime.id)}
                kind="anime"
                id={String(anime.id)}
                title={anime.title}
                cover={anime.cover}
                rank={index + 1}
                subtitle={[
                  anime.year,
                  anime.format,
                  anime.episodes ? `${anime.episodes} eps` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
            {animeTrending.isError ? <EmptyRow message="Não foi possível carregar os animes agora." /> : null}
          </Row>

          <Row title="Novos episódios" action={{ to: "/animes", label: "Ver tudo" }}>
            {animeNew.isLoading ? <PosterSkeleton count={6} /> : null}
            {(animeNew.data?.items ?? []).slice(0, 12).map((anime) => (
              <PosterCard
                key={String(anime.id)}
                kind="anime"
                id={String(anime.id)}
                title={anime.title}
                cover={anime.cover}
                badge={anime.episodes ? `EP ${anime.episodes}` : "NOVO"}
                subtitle={[anime.status, anime.score ? `★ ${anime.score.toFixed(1)}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))
          </Row>

          {watching.length > 0 ? (
            <Row title="Continue assistindo">
              {watching.slice(0, 8).map((entry) => (
                <WideProgressCard key={`${entry.kind}-${entry.id}`} entry={entry} />
              ))
            </Row>
          ) : null}

          <Row title="Lançamento" action={{ to: "/animes", label: "Ver tudo" }}>
            {animeYear.isLoading ? <PosterSkeleton count={6} /> : null}
            {(animeYear.data?.items ?? []).slice(0, 6).map((anime) => (
              <div key={anime.id} className="group relative rounded-2xl bg-white/5 p-4 hover:bg-white/10 transition">
                <div className="flex items-center gap-3">
                  {anime.cover ? (
                    <img
                      src={anime.cover}
                      alt={`Capa de ${anime.title}`}
                      loading="lazy"
                      className="shrink-0 rounded-xl bg-muted w-16 h-20 object-cover"
                    />
                  ) : (
                    <div className="shrink-0 rounded-xl bg-gradient-to-br from-secondary to-card w-16 h-20 flex items-center justify-center text-[11px] text-muted-foreground">
                      {anime.title?.charAt(0).toUpperCase() || "—"}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 font-semibold text-sm">{anime.title}</p>
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                    {[anime.year, anime.season, anime.format].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
            ))
          </Row>

          <Row title="Comédia" action={{ to: "/animes", label: "Ver tudo" }}>
            {animeComedy.isLoading ? <PosterSkeleton count={6} /> : null}
            {(animeComedy.data?.items ?? []).slice(0, 12).map((anime) => (
              <PosterCard
                key={String(anime.id)}
                kind="anime"
                id={String(anime.id)}
                title={anime.title}
                cover={anime.cover}
                subtitle={anime.genres.slice(0, 2).join(" · ")}
              />
            ))
          </Row>

          <Row title="Romance" action={{ to: "/animes", label: "Ver tudo" }}>
            {animeRomance.isLoading ? <PosterSkeleton count={6} /> : null}
            {(animeRomance.data?.items ?? []).slice(0, 12).map((anime) => (
              <PosterCard
                key={String(anime.id)}
                kind="anime"
                id={String(anime.id)}
                title={anime.title}
                cover={anime.cover}
                subtitle={anime.genres.slice(0, 2).join(" · ")}
              />
            ))
          </Row>

          <Row title="Talvez você goste" action={{ to: "/mangas", label: "Ver tudo" }}>
            {mangaYouMayLike.isLoading ? <PosterSkeleton count={6} /> : null}
            {(mangaYouMayLike.data?.items ?? []).slice(0, 12).map((manga) => (
              <PosterCard
                key={manga.id}
                kind="manga"
                id={manga.id}
                title={manga.title}
                cover={manga.cover}
                subtitle={[manga.authors[0] || "", manga.year || ""].filter(Boolean).join(" · ")}
              />
            ))
          </Row>
        </main>

        <div className="mt-8">
          <h3 className="text-xl font-bold text-white mb-4">Mangás por Idioma</h3>
          <p className="text-white/60 mb-4">
            Total: {totalMangas} mangás
          </p>
          <p className="text-white/60">
            <strong>Critério:</strong> Idioma original (baseado na API MangaDex). Clique em "Pt" ou "En" para filtrar.
          </p>
          <p className="text-white/60 mt-2">
            <strong>Classificação:</strong> {ratingFilter === "all" ? "Livre a todos" : ratingFilter === "safe" ? "Livre" : ratingFilter === "suggestive" ? "Livre e leve" : "+16/+18"}. Clique para filtrar.
          </p>
        </div>

        <div className="mt-6">
          <h3 className="text-xl font-bold text-white mb-4">Últimos Mangás</h3>
          <div className="grid grid-cols-2 gap-4">
            {filteredByRating.slice(0, 8).map((manga) => (
              <PosterCard
                key={manga.id}
                kind="manga"
                id={manga.id}
                title={manga.title}
                cover={manga.cover}
                subtitle={[manga.authors[0] || "", manga.year || ""].filter(Boolean).join(" · ")}
              />
            ))}
            {filteredByRating.length > 8 && (
              <p className="mt-2 text-sm text-white/60">
                Mostrando 8 de {filteredByRating.length} mangás
              </p>
            )}
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}