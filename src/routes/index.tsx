import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { searchManga, getLatestChapters } from "@/lib/manga.functions";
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
import { AiBubble } from "@/components/AiBubble";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tomato — Mangás" },
      {
        name: "description",
        content:
          "Catálogo de mangás: descubra obras, acompanhe capítulos e continue de onde parou.",
      },
      { property: "og:title", content: "Tomato — Mangás" },
      {
        property: "og:description",
        content: "Descubra mangás, favorite suas obras e continue de onde parou.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const fetchManga = useServerFn(searchManga);
  const progress = useProgress();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");

  const mangaTrending = useQuery({
    queryKey: ["home", "manga", "trending"],
    queryFn: () =>
      fetchManga({ data: { query: "", offset: 0, limit: 12, ratings: ["safe", "suggestive", "erotica"] } }),
    staleTime: 600_000,
  });

  const mangaNew = useQuery({
    queryKey: ["home", "manga", "new"],
    queryFn: () =>
      fetchManga({ data: { query: "", offset: 0, limit: 12, ratings: ["safe", "suggestive", "erotica"] } }),
    staleTime: 600_000,
  });

  const mangaYear = useQuery({
    queryKey: ["home", "manga", "year"],
    queryFn: () =>
      fetchManga({ data: { query: "", offset: 0, limit: 12, ratings: ["safe", "suggestive", "erotica"] } }),
    staleTime: 600_000,
  });

  const mangaComedy = useQuery({
    queryKey: ["home", "manga", "comedy"],
    queryFn: () =>
      fetchManga({ data: { query: "", offset: 0, limit: 12, ratings: ["safe", "suggestive", "erotica"] } }),
    staleTime: 600_000,
  });

  const mangaRomance = useQuery({
    queryKey: ["home", "manga", "romance"],
    queryFn: () =>
      fetchManga({ data: { query: "", offset: 0, limit: 12, ratings: ["safe", "suggestive", "erotica"] } }),
    staleTime: 600_000,
  });

  const latestChapters = useServerFn(getLatestChapters);
  const latestChaptersQuery = useQuery({
    queryKey: ["home", "latest-chapters"],
    queryFn: () => latestChapters({ data: { limit: 12 } }),
    staleTime: 5 * 60 * 1000,
  });

  const reading = progress.filter((entry) => entry.kind === "manga");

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
          <Row title="Em alta" action={{ to: "/mangas", label: "Ver tudo" }}>
            {mangaTrending.isLoading ? <PosterSkeleton count={6} /> : null}
            {(mangaTrending.data?.items ?? []).slice(0, 12).map((manga, index) => (
              <PosterCard
                key={manga.id}
                kind="manga"
                id={manga.id}
                title={manga.title}
                cover={manga.cover}
                rank={index + 1}
                subtitle={[manga.authors[0], manga.year].filter(Boolean).join(" · ")}
              />
            ))}
            {mangaTrending.isError ? (
              <EmptyRow message="Não foi possível carregar os mangás agora." />
            ) : null}
          </Row>

          <Row title="Novos capítulos" action={{ to: "/mangas", label: "Ver tudo" }}>
            {mangaNew.isLoading ? <PosterSkeleton count={6} /> : null}
            {(mangaNew.data?.items ?? []).slice(0, 12).map((manga) => (
              <PosterCard
                key={manga.id}
                kind="manga"
                id={manga.id}
                title={manga.title}
                cover={manga.cover}
                badge="NOVO"
                subtitle={[manga.year, manga.status].filter(Boolean).join(" · ")}
              />
            ))}
          </Row>

          {reading.length > 0 ? (
            <Row title="Continue lendo">
              {reading.slice(0, 8).map((entry) => (
                <WideProgressCard key={`${entry.kind}-${entry.id}`} entry={entry} />
              ))}
            </Row>
          ) : null}

          <Row title="Lançamento" action={{ to: "/mangas", label: "Ver tudo" }}>
            {mangaYear.isLoading ? <PosterSkeleton count={6} /> : null}
            {(mangaYear.data?.items ?? []).slice(0, 6).map((manga) => (
              <div
                key={manga.id}
                className="group relative w-64 shrink-0 rounded-2xl bg-white/5 p-4 transition hover:bg-white/10"
              >
                <div className="flex items-center gap-3">
                  {manga.cover ? (
                    <img
                      src={manga.cover}
                      alt={`Capa de ${manga.title}`}
                      loading="lazy"
                      className="h-20 w-16 shrink-0 rounded-xl bg-muted object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-secondary to-card text-[11px] text-muted-foreground">
                      {manga.title?.charAt(0).toUpperCase() || "—"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-semibold">{manga.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                      {[manga.year, manga.status].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </Row>

          <Row title="Comédia" action={{ to: "/mangas", label: "Ver tudo" }}>
            {mangaComedy.isLoading ? <PosterSkeleton count={6} /> : null}
            {(mangaComedy.data?.items ?? []).slice(0, 12).map((manga) => (
              <PosterCard
                key={manga.id}
                kind="manga"
                id={manga.id}
                title={manga.title}
                cover={manga.cover}
                subtitle={manga.tags.slice(0, 2).join(" · ")}
              />
            ))}
          </Row>

          <Row title="Romance" action={{ to: "/mangas", label: "Ver tudo" }}>
            {mangaRomance.isLoading ? <PosterSkeleton count={6} /> : null}
            {(mangaRomance.data?.items ?? []).slice(0, 12).map((manga) => (
              <PosterCard
                key={manga.id}
                kind="manga"
                id={manga.id}
                title={manga.title}
                cover={manga.cover}
                subtitle={manga.tags.slice(0, 2).join(" · ")}
              />
            ))}
          </Row>

          <Row title="Talvez você goste" action={{ to: "/mangas", label: "Ver tudo" }}>
            {mangaTrending.isLoading ? <PosterSkeleton count={6} /> : null}
            {(mangaTrending.data?.items ?? []).slice(0, 12).map((manga) => (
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

          <Row title="Próximos capítulos" action={{ to: "/proximos-capitulos", label: "Ver tudo" }}>
            {latestChaptersQuery.isLoading ? (
              <div className="flex gap-3 overflow-x-auto px-4 pb-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <PosterSkeleton key={i} count={1} />
                ))}
              </div>
            ) : null}
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
              {(latestChaptersQuery.data?.items ?? []).map((chapter) => (
                <Link
                  key={chapter.chapterId}
                  to="/read/$chapterId"
                  params={{ chapterId: chapter.chapterId }}
                  search={{ m: chapter.mangaId, cover: chapter.cover ?? undefined, title: chapter.mangaTitle }}
                  className="shrink-0 w-32 sm:w-36"
                >
                  <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-card ring-1 ring-white/5">
                    {chapter.cover ? (
                      <img
                        src={chapter.cover}
                        alt={`Capa de ${chapter.mangaTitle}`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : null}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/0 to-black/0" />
                    {chapter.chapter ? (
                      <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                        Cap. {chapter.chapter}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-1 text-[12px] font-semibold text-foreground/95 truncate">
                    {chapter.mangaTitle}
                  </p>
                  {chapter.group ? (
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground truncate">
                      {chapter.group}
                    </p>
                  ) : null}
                </Link>
              ))}
            </div>
            {latestChaptersQuery.isError ? (
              <EmptyRow message="Não foi possível carregar os capítulos agora." />
            ) : null}
          </Row>
        </main>
      </div>

      <AiBubble mangaId="" chapterId="" />
      <BottomNav />
    </div>
  );
}
