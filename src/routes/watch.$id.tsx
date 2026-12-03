import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { ChevronLeft, FastForward, Pause, Play, SkipForward } from "lucide-react";
import { getAnime, getAnimeEpisodes, getAnimeVideos } from "@/lib/anime.functions";
import { useSettings, saveProgress } from "@/lib/local-store";
import { BottomNav } from "@/components/BottomNav";

export const Route = createFileRoute("/watch/$id")({
  validateSearch: (search: Record<string, unknown>) => ({
    ep: Math.max(1, Number(search["ep"]) || 1),
  }),
  head: () => ({
    meta: [
      { title: "Player de anime — Tomato" },
      {
        name: "description",
        content:
          "Assista com controles de pausa, pular abertura e próximo episódio, com a lista de episódios sempre à mão.",
      },
      { property: "og:title", content: "Player de anime — Tomato" },
      { property: "og:description", content: "Player com pausa, pular abertura e próximo episódio." },
      { property: "og:type", content: "video.episode" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Watch,
});

function Watch() {
  const { id } = Route.useParams();
  const { ep } = Route.useSearch();
  const navigate = useNavigate();
  const numId = Number(id);
  const { settings } = useSettings();
  const frameRef = useRef<HTMLIFrameElement>(null);

  const fetchAnime = useServerFn(getAnime);
  const fetchEpisodes = useServerFn(getAnimeEpisodes);
  const fetchVideos = useServerFn(getAnimeVideos);

  const { data: anime } = useQuery({
    queryKey: ["anime", numId],
    queryFn: () => fetchAnime({ data: { id: numId } }),
  });
  const { data: eps } = useQuery({
    queryKey: ["anime-eps", numId],
    queryFn: () => fetchEpisodes({ data: { id: numId } }),
  });
  const { data: videos } = useQuery({
    queryKey: ["anime-videos", numId],
    queryFn: () => fetchVideos({ data: { id: numId } }),
  });

  const list = eps?.items ?? [];
  const index = list.findIndex((e) => e.id === ep);
  const current = list[index] ?? null;
  const previous = index > 0 ? list[index - 1] : null;
  const next = index >= 0 && index + 1 < list.length ? list[index + 1] : null;

  // The embedded video is a trailer, never an episode stream.
  const videoId = videos?.[0]?.youtubeId ?? anime?.trailerId ?? null;

  useEffect(() => {
    if (!anime) return;
    const total = anime.episodes ?? list.length;
    saveProgress({
      kind: "anime",
      id,
      label: anime.title,
      href: `/watch/${id}?ep=${ep}`,
      cover: anime.cover,
      subtitle: `Episódio ${ep}`,
      ...(total > 0 ? { progress: Math.min(1, ep / total) } : {}),
    });
  }, [anime, id, ep, current, list.length]);

  function command(func: string, args: unknown[] = []) {
    frameRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "https://www.youtube-nocookie.com",
    );
  }

  function goTo(epId: number) {
    navigate({ to: "/watch/$id", params: { id }, search: { ep: epId } });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-background/90 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <Link
            to="/anime/$id"
            params={{ id }}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/5 px-3 py-2 text-xs font-semibold text-foreground/80 transition hover:bg-white/10"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Ficha</span>
          </Link>
          <span className="truncate text-sm font-semibold">{anime?.title ?? ""}</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Trailer oficial
        </p>
        <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-white/10">
          {videoId ? (
            <iframe
              ref={frameRef}
              key={videoId}
              title={`${anime?.title ?? "Anime"} — trailer oficial`}
              src={`https://www.youtube-nocookie.com/embed/${videoId}?enablejsapi=1&rel=0`}
              allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="aspect-video w-full"
            />
          ) : (
            <div className="flex aspect-video items-center justify-center px-6 text-center text-sm text-muted-foreground">
              Nenhum vídeo oficial disponível para este título.
            </div>
          )}
        </div>

        <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
          <button
            onClick={() => command("playVideo")}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            <Play className="h-4 w-4" /> Reproduzir
          </button>
          <button
            onClick={() => command("pauseVideo")}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm transition hover:bg-white/5"
          >
            <Pause className="h-4 w-4" /> Pausar
          </button>
          <button
            onClick={() => command("seekTo", [settings.skipIntroSeconds, true])}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm transition hover:bg-white/5"
          >
            <FastForward className="h-4 w-4" /> Pular abertura ({settings.skipIntroSeconds}s)
          </button>
          <button
            disabled={!next}
            onClick={() => next && goTo(next.id)}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm transition hover:bg-white/5 disabled:opacity-40"
          >
            <SkipForward className="h-4 w-4" /> Próximo
          </button>
          {previous && (
            <button
              onClick={() => goTo(previous.id)}
              className="shrink-0 rounded-full border border-white/10 px-4 py-2 text-sm transition hover:bg-white/5"
            >
              Episódio anterior
            </button>
          )}
        </div>

        <h1 className="mt-6 text-xl font-bold">
          Ep. {current?.id ?? ep}
          {current?.title ? ` — ${current.title}` : ""}
        </h1>
        {eps && !current && (
          <p className="mt-2 text-sm text-muted-foreground">
            Este episódio não consta na lista disponível. Selecione outro episódio abaixo.
          </p>
        )}
        {current?.url && (
          <a
            href={current.url}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
          >
            Assistir episódio {current.site ? `no ${current.site}` : "no serviço oficial"}
          </a>
        )}
        {!current?.url && anime?.streamingOn?.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {anime.streamingOn.map((s) => (
              <a
                key={s.url}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm transition hover:bg-white/5"
              >
                {s.icon && <img src={s.icon} alt="" className="h-4 w-4 rounded" />}
                Assistir no {s.site}
              </a>
            ))}
          </div>
        ) : null}
        <p className="mt-2 text-xs text-muted-foreground">
          Exibimos vídeos oficiais (trailers e prévias) e enviamos você ao serviço licenciado para o
          episódio completo.
        </p>

        <section className="mt-8">
          <h2 className="text-lg font-bold">Episódios</h2>
          <ul className="mt-3 space-y-1">
            {list.map((e) => (
              <li key={e.id}>
                <button
                  onClick={() => goTo(e.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-1.5 py-2.5 text-left transition hover:bg-white/5 ${
                    e.id === ep ? "bg-white/5" : ""
                  }`}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                    {e.id}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{e.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {e.filler ? "Filler" : e.recap ? "Recap" : ""}
                  </span>
                </button>
              </li>
            ))}
            {!list.length && (
              <li className="px-2 py-8 text-sm text-muted-foreground">
                Lista de episódios indisponível.
              </li>
            )}
          </ul>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
