import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ExternalLink, Heart, Play } from "lucide-react";
import { getAnime, getAnimeEpisodes } from "@/lib/anime.functions";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { PosterCard } from "@/components/MediaCards";
import { useFavorites, useProgress } from "@/lib/local-store";
import { cleanDescription } from "@/lib/format";

export const Route = createFileRoute("/anime/$id")({
  head: () => ({
    meta: [
      { title: "Detalhes do anime — Tomato" },
      {
        name: "description",
        content:
          "Sinopse, estúdio, ano, nota, gêneros, personagens, obras relacionadas e lista completa de episódios do anime.",
      },
      { property: "og:title", content: "Detalhes do anime — Tomato" },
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

type Tab = "details" | "episodes";

function AnimePage() {
  const { id } = Route.useParams();
  const numId = Number(id);
  const fetchAnime = useServerFn(getAnime);
  const fetchEpisodes = useServerFn(getAnimeEpisodes);
  const progress = useProgress();
  const { isFavorite, toggle } = useFavorites();

  const [tab, setTab] = useState<Tab>("details");
  const [expanded, setExpanded] = useState(false);

  const { data: anime, isError } = useQuery({
    queryKey: ["anime", numId],
    queryFn: () => fetchAnime({ data: { id: numId } }),
  });
  const { data: eps, isFetching } = useQuery({
    queryKey: ["anime-eps", numId],
    queryFn: () => fetchEpisodes({ data: { id: numId } }),
  });

  const saved = progress.find((entry) => entry.kind === "anime" && entry.id === id);
  const savedEp = saved ? Number(/ep=(\d+)/.exec(saved.href)?.[1]) : NaN;
  const startEp = Number.isFinite(savedEp) && savedEp > 0 ? savedEp : 1;

  const favoriteActive = anime ? isFavorite("anime", id) : false;
  const synopsis = cleanDescription(anime?.synopsis);
  const isLongSynopsis = synopsis.length > 320;
  const episodeCount = anime?.episodes ?? eps?.items.length ?? 0;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader back={{ to: "/animes", label: "Animes" }} title={anime?.title ?? "Anime"} />

      <main className="mx-auto max-w-3xl pb-10">
        {isError ? (
          <p className="px-4 py-10 text-sm text-muted-foreground">
            Não foi possível carregar este anime. Tente novamente em instantes.
          </p>
        ) : !anime ? (
          <p className="px-4 py-10 text-sm text-muted-foreground">Carregando anime...</p>
        ) : (
          <>
            <section className="relative overflow-hidden px-4 pb-6 pt-6">
              <div className="pointer-events-none absolute inset-0">
                {anime.banner ?? anime.cover ? (
                  <img
                    src={(anime.banner ?? anime.cover) as string}
                    alt=""
                    className="h-full w-full scale-125 object-cover opacity-30 blur-3xl"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/70 to-background" />
              </div>

              <div className="relative flex flex-col items-center text-center">
                <div className="h-52 w-36 overflow-hidden rounded-2xl bg-muted shadow-2xl shadow-black/50 ring-1 ring-white/10">
                  {anime.cover ? (
                    <img
                      src={anime.cover}
                      alt={`Capa de ${anime.title}`}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>

                <h1 className="mt-4 line-clamp-2 text-2xl font-black tracking-tight">
                  {anime.title}
                </h1>
                <p className="mt-1 text-xs text-muted-foreground">
                  {[anime.year, anime.season, anime.format, anime.status]
                    .filter(Boolean)
                    .join(" · ")}
                </p>

                <div className="mt-5 flex items-center justify-center gap-7">
                  <Stat value={episodeCount ? String(episodeCount) : "—"} label="Episódios" />
                  <Stat
                    value={anime.score ? anime.score.toFixed(1) : "—"}
                    label="Nota"
                  />
                  <button
                    onClick={() =>
                      toggle({
                        kind: "anime",
                        id,
                        title: anime.title,
                        cover: anime.cover,
                        subtitle: anime.year ? String(anime.year) : null,
                      })
                    }
                    className="flex flex-col items-center"
                    aria-pressed={favoriteActive}
                  >
                    <Heart
                      className={`h-5 w-5 ${favoriteActive ? "fill-primary text-primary" : "text-muted-foreground"}`}
                    />
                    <span className="mt-0.5 text-[11px] text-muted-foreground">
                      {favoriteActive ? "Favoritado" : "Favoritar"}
                    </span>
                  </button>
                </div>

                <div className="mt-5 flex flex-col items-center">
                  <Link
                    to="/watch/$id"
                    params={{ id }}
                    search={{ ep: startEp }}
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {saved ? "Continuar" : "Assistir"}
                  </Link>
                  {saved ? (
                    <p className="mt-1.5 text-[11px] text-muted-foreground">Episódio {startEp}</p>
                  ) : null}
                </div>
              </div>
            </section>

            <div className="no-scrollbar -mt-1 flex gap-2 overflow-x-auto px-4 pb-3">
              {anime.genres.slice(0, 14).map((genre) => (
                <span
                  key={genre}
                  className="shrink-0 rounded-full bg-white/5 px-3 py-1.5 text-xs font-medium text-foreground/80 ring-1 ring-white/5"
                >
                  {genre}
                </span>
              ))}
            </div>

            <div className="sticky top-[65px] z-30 flex border-b border-white/5 bg-background/90 px-4 backdrop-blur-xl">
              <TabButton active={tab === "details"} onClick={() => setTab("details")}>
                Detalhes
              </TabButton>
              <TabButton active={tab === "episodes"} onClick={() => setTab("episodes")}>
                Episódios{episodeCount ? ` (${episodeCount})` : ""}
              </TabButton>
            </div>

            {tab === "details" ? (
              <section className="px-4 py-5">
                <p
                  className={`whitespace-pre-line text-sm leading-relaxed text-muted-foreground ${
                    expanded ? "" : "line-clamp-5"
                  }`}
                >
                  {synopsis || "Sem sinopse disponível."}
                </p>
                {isLongSynopsis ? (
                  <button
                    onClick={() => setExpanded((value) => !value)}
                    className="mt-2 text-xs font-semibold text-primary"
                  >
                    {expanded ? "Ver menos" : "Ver mais"}
                  </button>
                ) : null}

                <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
                  <Info label="Estúdio" value={anime.studios.join(", ")} />
                  <Info label="Ano" value={anime.year ? String(anime.year) : ""} />
                  <Info label="Temporada" value={anime.season ?? ""} />
                  <Info label="Formato" value={anime.format ?? ""} />
                  <Info label="Status" value={anime.status ?? ""} />
                  <Info
                    label="Duração"
                    value={anime.duration ? `${anime.duration} min` : ""}
                  />
                </dl>

                {anime.streamingOn.length > 0 && (
                  <div className="mt-7">
                    <h2 className="text-sm font-bold">Onde assistir (licenciado)</h2>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {anime.streamingOn.map((s) => (
                        <a
                          key={s.url}
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5"
                        >
                          {s.icon && <img src={s.icon} alt="" className="h-4 w-4 rounded" />}
                          {s.site}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {anime.characters.length > 0 && (
                  <div className="mt-7">
                    <h2 className="text-sm font-bold">Personagens</h2>
                    <div className="no-scrollbar -mx-4 mt-3 flex gap-4 overflow-x-auto px-4">
                      {anime.characters.map((c) => (
                        <div key={c.id} className="w-20 shrink-0 text-center">
                          <div className="mx-auto aspect-square overflow-hidden rounded-full bg-muted ring-1 ring-white/10">
                            {c.image && (
                              <img
                                src={c.image}
                                alt={c.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <p className="mt-2 line-clamp-2 text-[11px] font-medium">{c.name}</p>
                          {c.role === "MAIN" && (
                            <p className="text-[10px] uppercase text-muted-foreground">Principal</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {anime.relations.length > 0 && (
                  <div className="mt-7">
                    <h2 className="text-sm font-bold">Obras relacionadas</h2>
                    <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
                      {anime.relations.map((r) => (
                        <PosterCard
                          key={`${r.id}-${r.relationType ?? ""}`}
                          fluid
                          kind="anime"
                          id={String(r.id)}
                          title={r.title}
                          cover={r.cover}
                          subtitle={r.relationType ?? r.format}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {anime.infoLinks.length > 0 && (
                  <div className="mt-7 flex flex-wrap gap-2">
                    {anime.infoLinks.map((l) => (
                      <a
                        key={l.url}
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5"
                      >
                        {l.site}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <section className="px-4 py-5">
                <ul className="space-y-1">
                  {(eps?.items ?? []).map((episode, index) => {
                    const active = episode.id === startEp && Boolean(saved);
                    return (
                      <li key={episode.id}>
                        <Link
                          to="/watch/$id"
                          params={{ id }}
                          search={{ ep: episode.id || index + 1 }}
                          className={`flex items-center gap-3 rounded-2xl px-1.5 py-2.5 transition hover:bg-white/5 ${
                            active ? "bg-white/5" : ""
                          }`}
                        >
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                            {episode.id}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{episode.title}</p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {[episode.filler ? "Filler" : null, episode.recap ? "Recap" : null]
                                .filter(Boolean)
                                .join(" · ") || "Episódio"}
                            </p>
                          </div>
                          <Play className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </Link>
                      </li>
                    );
                  })}
                  {!eps?.items.length && (
                    <li className="px-2 py-8 text-sm text-muted-foreground">
                      {isFetching
                        ? "Carregando episódios..."
                        : "Lista de episódios indisponível."}
                    </li>
                  )}
                </ul>
              </section>
            )}
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-lg font-black leading-none">{value}</span>
      <span className="mt-1 text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative px-4 py-3 text-xs font-bold uppercase tracking-wide transition ${
        active ? "text-primary" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
      {active ? (
        <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-primary" />
      ) : null}
    </button>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
