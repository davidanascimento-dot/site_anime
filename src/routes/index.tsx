import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { searchAnime } from "@/lib/anime.functions";
import { searchManga } from "@/lib/manga.functions";
import { useProgress } from "@/lib/local-store";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import {
  EmptyRow,
  PosterCard,
  PosterSkeleton,
  Row,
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
  const progress = useProgress();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");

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

  const mangaYouMayLike = useQuery({
    queryKey: ["home", "manga", "like"],
    queryFn: () =>
      fetchManga({
        data: { query: "", offset: 18, limit: 18, ratings: ["safe", "suggestive", "erotica"] },
      }),
    staleTime: 600_000,
  });

  const watching = progress.filter((entry) => entry.kind === "anime");

  const animeTrendingData = animeTrending.data?.items ?? [];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader
        search={{
          value: searchTerm,
          onChange: setSearchTerm,
          onSubmit: (value) =>
            navigate({
              to: "/mangas",
              search: value.trim() ? { q: value } : {},
            }),
          placeholder: "O que está procurando?",
        }}
      />

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-2">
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
            {animeTrending.isError ? (
              <EmptyRow message="Não foi possível carregar os animes agora." />
            ) : null}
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
            ))}
          </Row>

          {watching.length > 0 ? (
            <Row title="Continue assistindo">
              {watching.slice(0, 8).map((entry) => (
                <WideProgressCard key={`${entry.kind}-${entry.id}`} entry={entry} />
              ))}
            </Row>
          ) : null}

          <Row title="Lançamento" action={{ to: "/animes", label: "Ver tudo" }}>
            {animeYear.isLoading ? <PosterSkeleton count={6} /> : null}
            {(animeYear.data?.items ?? []).slice(0, 6).map((anime) => (
              <div
                key={anime.id}
                className="group relative w-64 shrink-0 rounded-2xl bg-white/5 p-4 transition hover:bg-white/10"
              >
                <div className="flex items-center gap-3">
                  {anime.cover ? (
                    <img
                      src={anime.cover}
                      alt={`Capa de ${anime.title}`}
                      loading="lazy"
                      className="h-20 w-16 shrink-0 rounded-xl bg-muted object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-secondary to-card text-[11px] text-muted-foreground">
                      {anime.title?.charAt(0).toUpperCase() || "—"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-semibold">{anime.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                      {[anime.year, anime.season, anime.format].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </div>
              </div>
            ))}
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
            ))}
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
            ))}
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
            ))}
          </Row>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
