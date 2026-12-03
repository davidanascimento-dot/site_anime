import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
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
    queryFn: () =>
      fetchAnime({ data: { page: 1, rating: "pg13", year: new Date().getFullYear() } }),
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

  const mangaPopular = useQuery({
    queryKey: ["home", "manga", "popular"],
    queryFn: () => fetchManga({ data: { query: "", offset: 0, limit: 18, ratings: ["safe"] } }),
    staleTime: 600_000,
  });

  const mangaYouMayLike = useQuery({
    queryKey: ["home", "manga", "like"],
    queryFn: () =>
      fetchManga({ data: { query: "", offset: 18, limit: 18, ratings: ["safe", "suggestive"] } }),
    staleTime: 600_000,
  });

  const updates = useQuery({
    queryKey: ["home", "updates"],
    queryFn: () => fetchLatest({ data: { limit: 18 } }),
    staleTime: 120_000,
  });

  const watching = progress.filter((entry) => entry.kind === "anime");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-2">
        <Row title="Em alta" action={{ to: "/animes", label: "Ver tudo" }}>
          {animeTrending.isLoading ? <PosterSkeleton count={6} /> : null}
          {(animeTrending.data?.items ?? []).slice(0, 12).map((anime, index) => (
            <PosterCard
              key={anime.id}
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
              key={anime.id}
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

        <Row title="Recém adicionados" action={{ to: "/mangas", label: "Ver tudo" }}>
          {updates.isLoading ? <PosterSkeleton count={6} /> : null}
          {(updates.data?.items ?? []).slice(0, 12).map((update) => (
            <UpdateCard key={update.chapterId} update={update} />
          ))}
          {updates.isError ? <EmptyRow message="As atualizações não carregaram agora." /> : null}
        </Row>

        {progress.length > 0 ? (
          <Row title="Seu histórico">
            {progress.slice(0, 8).map((entry) => (
              <WideProgressCard key={`hist-${entry.kind}-${entry.id}`} entry={entry} />
            ))}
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

                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 font-semibold text-sm">{anime.title}</p>
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                    {[anime.year, anime.season, anime.format].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground capitalize">{anime.year ?? "—"} · {anime.genres.slice(0, 2).join(" · ")}</p>
              <div className="mt-2 flex items-center gap-1">
                {anime.genres.slice(0, 2).map((g) => (
                  <span key={g} className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    {g}
                  </span>
                ))}
              </div>
            </div>
          ))}
          {animeYear.isError ? <EmptyRow message="Não foi possível carregar lançamentos agora." /> : null}
        </Row>

        <Row title="Comédia" action={{ to: "/animes", label: "Ver tudo" }}>
          {animeComedy.isLoading ? <PosterSkeleton count={6} /> : null}
          {(animeComedy.data?.items ?? []).slice(0, 12).map((anime) => (
            <PosterCard
              key={anime.id}
              kind="anime"
              id={String(anime.id)}
              title={anime.title}
              cover={anime.cover}
              subtitle={anime.genres.slice(0, 2).join(" · ")}
            />
          ))}
        </Row>

        <Row title="Recomendados" action={{ to: "/mangas", label: "Ver tudo" }}>
          {mangaPopular.isLoading ? <PosterSkeleton count={6} /> : null}
          {(mangaPopular.data?.items ?? []).slice(0, 12).map((manga) => (
            <PosterCard
              key={manga.id}
              kind="manga"
              id={manga.id}
              title={manga.title}
              cover={manga.cover}
              subtitle={[manga.authors[0], manga.year].filter(Boolean).join(" · ")}
            />
          ))}
        </Row>

        <Row title="Romance" action={{ to: "/animes", label: "Ver tudo" }}>
          {animeRomance.isLoading ? <PosterSkeleton count={6} /> : null}
          {(animeRomance.data?.items ?? []).slice(0, 12).map((anime) => (
            <PosterCard
              key={anime.id}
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
              subtitle={[manga.authors[0], manga.year].filter(Boolean).join(" · ")}
            />
          ))}
        </Row>
      </main>

      <BottomNav />
    </div>
  );
}
