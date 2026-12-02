import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getAnime, getAnimeEpisodes } from "@/lib/anime.functions";
import { BottomNav } from "@/components/BottomNav";
import { FavoriteButton } from "@/components/FavoriteButton";
import { AnimeCard } from "./animes";

export const Route = createFileRoute("/anime/$id")({
  head: () => ({
    meta: [
      { title: "Ficha do anime — MangaHub" },
      {
        name: "description",
        content:
          "Sinopse, estúdio, ano, nota, gêneros, personagens, obras relacionadas e lista completa de episódios do anime.",
      },
      { property: "og:title", content: "Ficha do anime — MangaHub" },
      {
        property: "og:description",
        content: "Detalhes do anime, personagens e episódios prontos para assistir.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnimePage,
});

function AnimePage() {
  const { id } = Route.useParams();
  const numId = Number(id);
  const fetchAnime = useServerFn(getAnime);
  const fetchEpisodes = useServerFn(getAnimeEpisodes);

  const { data: anime, isError } = useQuery({
    queryKey: ["anime", numId],
    queryFn: () => fetchAnime({ data: { id: numId } }),
  });
  const { data: eps, isFetching } = useQuery({
    queryKey: ["anime-eps", numId],
    queryFn: () => fetchEpisodes({ data: { id: numId } }),
  });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/60 px-4 py-3">
        <div className="mx-auto max-w-5xl">
          <Link to="/animes" className="text-sm text-muted-foreground hover:text-foreground">
            ← Voltar para animes
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {isError ? (
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar este anime. Tente novamente em instantes.
          </p>
        ) : !anime ? (
          <p className="text-sm text-muted-foreground">Carregando anime...</p>
        ) : (
          <>
            <div className="flex flex-col gap-6 sm:flex-row">
              <div className="w-44 shrink-0 overflow-hidden rounded-xl bg-muted">
                {anime.cover && (
                  <img src={anime.cover} alt={`Capa de ${anime.title}`} className="w-full" />
                )}
              </div>
              <div className="flex-1">
                <h1 className="text-2xl font-bold sm:text-3xl">{anime.title}</h1>
                {anime.titleJp && (
                  <p className="mt-1 text-sm text-muted-foreground">{anime.titleJp}</p>
                )}
                <p className="mt-3 text-sm text-muted-foreground">
                  {[
                    anime.year,
                    anime.season,
                    anime.format,
                    anime.episodes ? `${anime.episodes} eps` : null,
                    anime.status,
                    anime.rating,
                    anime.score ? `Nota ${anime.score}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {anime.genres.map((g) => (
                    <span
                      key={g}
                      className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground"
                    >
                      {g}
                    </span>
                  ))}
                </div>
                <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                  {anime.synopsis || "Sem sinopse disponível."}
                </p>
                {anime.studios.length > 0 && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Estúdio: {anime.studios.join(", ")}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    to="/watch/$id"
                    params={{ id }}
                    search={{ ep: 1 }}
                    className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
                  >
                    Assistir
                  </Link>
                  <FavoriteButton
                    favorite={{
                      kind: "anime",
                      id,
                      title: anime.title,
                      cover: anime.cover,
                      subtitle: anime.year ? String(anime.year) : null,
                    }}
                  />
                </div>
              </div>
            </div>

            {anime.streamingOn.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-bold">Onde assistir (licenciado)</h2>
                <div className="mt-4 flex flex-wrap gap-3">
                  {anime.streamingOn.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
                    >
                      {s.icon && <img src={s.icon} alt="" className="h-4 w-4 rounded" />}
                      {s.site}
                    </a>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Plataformas oficiais que licenciam este anime.
                </p>
              </section>
            )}

            {anime.characters.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-bold">Personagens</h2>
                <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
                  {anime.characters.map((c) => (
                    <div key={c.id} className="text-center">
                      <div className="aspect-square overflow-hidden rounded-full bg-muted">
                        {c.image && (
                          <img
                            src={c.image}
                            alt={c.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs font-medium">{c.name}</p>
                      {c.role === "MAIN" && (
                        <p className="text-[10px] uppercase text-muted-foreground">Principal</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="mt-10">
              <h2 className="text-xl font-bold">Episódios</h2>
              <ul className="mt-4 divide-y divide-border/60 rounded-xl border border-border/60">
                {(eps?.items ?? []).map((e, i) => (
                  <li key={e.id}>
                    <Link
                      to="/watch/$id"
                      params={{ id }}
                      search={{ ep: e.id || i + 1 }}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-accent"
                    >
                      <span className="font-medium">
                        {e.id}. {e.title}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {e.filler ? "Filler" : e.recap ? "Recap" : ""}
                      </span>
                    </Link>
                  </li>
                ))}
                {!eps?.items.length && (
                  <li className="px-4 py-6 text-sm text-muted-foreground">
                    {isFetching ? "Carregando episódios..." : "Lista de episódios indisponível."}
                  </li>
                )}
              </ul>
            </section>

            {anime.relations.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-bold">Obras relacionadas</h2>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  {anime.relations.map((r) => (
                    <AnimeCard
                      key={`${r.id}-${r.relationType ?? ""}`}
                      anime={{
                        id: r.id,
                        title: r.title,
                        titleJp: null,
                        synopsis: "",
                        cover: r.cover,
                        banner: null,
                        year: null,
                        episodes: null,
                        score: null,
                        status: null,
                        format: r.relationType ?? r.format,
                        season: null,
                        rating: null,
                        genres: [],
                        studios: [],
                        trailerId: null,
                        streamingOn: [],
                      }}
                    />
                  ))}
                </div>
              </section>
            )}

            {anime.infoLinks.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-bold">Mais informações</h2>
                <div className="mt-4 flex flex-wrap gap-3">
                  {anime.infoLinks.map((l) => (
                    <a
                      key={l.url}
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
                    >
                      {l.site}
                    </a>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
