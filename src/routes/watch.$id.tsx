import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Pause, Play, SkipForward, FastForward } from "lucide-react";
import { getAnime, getAnimeEpisodes, getAnimeVideos } from "@/lib/anime.functions";
import { useSettings, saveProgress } from "@/lib/local-store";
import { BottomNav } from "@/components/BottomNav";

export const Route = createFileRoute("/watch/$id")({
  validateSearch: (search: Record<string, unknown>) => ({
    ep: Math.max(1, Number(search["ep"]) || 1),
  }),
  head: () => ({
    meta: [
      { title: "Player de anime — MangaHub" },
      {
        name: "description",
        content:
          "Assista com controles de pausa, pular abertura e próximo episódio, com a lista de episódios sempre à mão.",
      },
      { property: "og:title", content: "Player de anime — MangaHub" },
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
  const videoId =
    videos?.[0]?.youtubeId ??
    anime?.trailerId ??
    null;

  useEffect(() => {
    if (!anime || !current) return;
    saveProgress({
      kind: "anime",
      id,
      label: `${anime.title} · Ep. ${ep}`,
      href: `/watch/${id}?ep=${ep}`,
    });
  }, [anime, id, ep, current]);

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
      <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <Link
          to="/anime/$id"
          params={{ id }}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Voltar para a ficha
        </Link>
        <span className="truncate text-sm font-semibold">{anime?.title ?? ""}</span>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <p className="mb-2 text-sm text-muted-foreground">Trailer oficial</p>
        <div className="overflow-hidden rounded-xl border border-border/60 bg-background">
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

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            onClick={() => command("playVideo")}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            <Play className="h-4 w-4" /> Reproduzir
          </button>
          <button
            onClick={() => command("pauseVideo")}
            className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm hover:bg-accent"
          >
            <Pause className="h-4 w-4" /> Pausar
          </button>
          <button
            onClick={() => command("seekTo", [settings.skipIntroSeconds, true])}
            className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm hover:bg-accent"
          >
            <FastForward className="h-4 w-4" /> Pular abertura ({settings.skipIntroSeconds}s)
          </button>
          <button
            disabled={!next}
            onClick={() => next && goTo(next.id)}
            className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm hover:bg-accent disabled:opacity-40"
          >
            <SkipForward className="h-4 w-4" /> Próximo episódio
          </button>
          {previous && (
            <button
              onClick={() => goTo(previous.id)}
              className="rounded-full border border-input px-4 py-2 text-sm hover:bg-accent"
            >
              Episódio anterior
            </button>
          )}
        </div>

        <h1 className="mt-6 text-xl font-bold">
          Ep. {current?.id ?? ep}
          {current?.title ? ` — ${current.title}` : ""}
        </h1>
        {eps && !current && <p className="mt-2 text-sm text-muted-foreground">Este episódio não consta na lista disponível. Selecione outro episódio abaixo.</p>}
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
                className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm hover:bg-accent"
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
          <ul className="mt-3 divide-y divide-border/60 rounded-xl border border-border/60">
            {list.map((e) => (
              <li key={e.id}>
                <button
                  onClick={() => goTo(e.id)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-accent ${
                    e.id === ep ? "bg-accent font-semibold" : ""
                  }`}
                >
                  <span>
                    {e.id}. {e.title}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {e.filler ? "Filler" : e.recap ? "Recap" : ""}
                  </span>
                </button>
              </li>
            ))}
            {!list.length && (
              <li className="px-4 py-6 text-sm text-muted-foreground">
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
