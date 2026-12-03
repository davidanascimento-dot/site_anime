import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Settings } from "lucide-react";
import { getChapterPages, getChapters } from "@/lib/manga.functions";
import { useSettings, useProfile, saveProgress } from "@/lib/local-store";
import { languageBadge, clamp01 } from "@/lib/format";
import { Button } from "@/components/ui/button";

function langLabel(language: string): string {
  if (language === "pt-br") return "PT-BR";
  if (language === "pt") return "PT";
  if (language === "en") return "EN";
  if (language === "es" || language === "es-la") return "ES";
  return language.toUpperCase();
}

export const Route = createFileRoute("/read/$chapterId")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { m?: string | undefined; cover?: string | undefined; title?: string | undefined } => ({
    m: typeof search["m"] === "string" ? search["m"] : undefined,
    cover: typeof search["cover"] === "string" ? search["cover"] : undefined,
    title: typeof search["title"] === "string" ? search["title"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Leitor de capítulo — Tomato" },
      { name: "description", content: "Leia o capítulo página por página direto no site." },
      { property: "og:title", content: "Leitor de capítulo — Tomato" },
      { property: "og:description", content: "Leitura de capítulos de mangá no navegador." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reader,
})

function Reader() {
  const { chapterId } = Route.useParams();
  const { m, cover, title } = Route.useSearch();
  const navigate = useNavigate();
  const { settings, update } = useSettings();
  const { profile } = useProfile();
  const fetchPages = useServerFn(getChapterPages);
  const fetchChapters = useServerFn(getChapters);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["pages", chapterId],
    queryFn: () => fetchPages({ data: { chapterId } }),
  });

  // A lista é montada a partir do próprio capítulo, sem depender do parâmetro
  // "m" da URL. Assim anterior/próximo sempre funcionam, mesmo em links antigos.
  const {
    data: chapters,
    isFetching: isLoadingChapters,
    isError: chaptersError,
    refetch: refetchChapters,
  } = useQuery({
    queryKey: ["chapters", "by-chapter", chapterId, m ?? ""],
    queryFn: () => fetchChapters({ data: m ? { chapterId, id: m } : { chapterId } }),
    staleTime: 300_000,
  });

  const mangaId = data?.mangaId ?? chapters?.mangaId ?? m;
  const list = chapters?.items ?? [];
  const index = chapters?.currentIndex ?? -1;
  const current = index >= 0 ? (list[index] ?? null) : null;
  const previous = chapters?.previous ?? null;
  const next = chapters?.next ?? null;

  // Determinar direção da leitura baseada nas configurações
  const readingDirection = settings.priorityRightToLeft ? "rtl" : "ltr";

  // State for reading settings panel
  const [showReadingSettings, setShowReadingSettings] = useState(false);

  // Funções para atualizar configurações de leitura
  const togglePriorityRightToLeft = () => {
    update({ priorityRightToLeft: !settings.priorityRightToLeft });
  };
  const toggleReadingFormat = () => {
    const newFormat = settings.readingFormat === "normal" ? "webtoon" : "normal";
    update({ readingFormat: newFormat });
  };
  const togglePageTurningMethod = () => {
    const methods: "touchCorners" | "volumeButtons" | "both" = 
      settings.pageTurningMethod === "both" ? "touchCorners" : 
      settings.pageTurningMethod === "touchCorners" ? "volumeButtons" : "both";
    update({ pageTurningMethod: methods });
  };

  useEffect(() => {
    if (!mangaId || !data) return;
    const currentNumber = Number(data.chapter);
    const total = chapters?.total ?? 0;
    const ratio =
      Number.isFinite(currentNumber) && total > 0 ? Math.min(1, currentNumber / total) : undefined;

    const params = new URLSearchParams({ m: mangaId });
    if (cover) params.set("cover", cover);
    if (title) params.set("title", title);

    saveProgress({
      kind: "manga",
      id: mangaId,
      label: title ?? (data.chapter ? `Capítulo ${data.chapter}` : "Leitura"),
      href: `/read/${chapterId}?${params.toString()}`,
      cover: cover ?? null,
      subtitle: data.chapter ? `Capítulo ${data.chapter}` : null,
      ...(ratio !== undefined ? { progress: ratio } : {}),
    });
  }, [data, chapterId, mangaId, chapters?.total, cover, title]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [chapterId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
        return;
      }
      if (event.key === "ArrowLeft" && previous) go(previous.id);
      if (event.key === "ArrowRight" && next) go(next.id);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function go(id: string) {
    navigate({ to: "/read/$chapterId", params: { chapterId: id }, search: { m: mangaId, cover, title } });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link
            to="/manga/$id"
            params={{ id: mangaId ?? "" }}
            disabled={!mangaId}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/5 px-3 py-2 text-xs font-semibold text-foreground/80 transition:hover:bg-white/10"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Obra</span>
          </Link>
          <span className="truncate text-sm font-semibold">
            {title ? `${title} · ` : ""}
            {data?.chapter ? `Cap. ${data.chapter}` : "Leitura"}
            {chapters?.total ? (
              <span className="ml-1 font-normal text-muted-foreground">de {chapters.total}</span>
            ) : null}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowReadingSettings((v) => !v)}
            className="rounded-full bg-white/5 px-3 py-1.5 text-xs text-foreground/80 transition:hover:bg-white/10"
            aria-label="Configurações de leitura"
          >
            <Settings className="h-4 w-4" />
          </Button>
          <span className="w-9 shrink-0" />
        </div>
      </header>

      {showReadingSettings && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xl z-50 flex items-center justify-center p-2">
          <div className="bg-white/10 rounded-lg p-4 max-w-sm w-full ring-1 ring-white/5">
            <h2 className="text-xl font-bold text-white mb-6">Configurações de Leitura</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-white/80 mb-2">Prioritar leitura direita para a esquerda</label>
                <label className="relative">
                  <input
                    type="checkbox"
                    checked={settings.priorityRightToLeft}
                    onChange={() => {
                      togglePriorityRightToLeft();
                      setShowReadingSettings(false);
                    }}
                    className="absolute opacity-0 w-4 h-4"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-primary/20 w-5 h-5 transition"></span>
                  <span className="ml-4 text-white/80 text-sm">
                    {settings.priorityRightToLeft ? "Ligado" : "Desligado"}
                  </span>
                </label>
              </div>

              <div>
                <label className="block text-sm text-white/80 mb-2">Formato da leitura</label>
                <select
                  value={settings.readingFormat}
                  onChange={(e) => {
                    const newFormat = e.target.value as "normal" | "webtoon";
                    toggleReadingFormat();
                  }}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
                >
                  <option value="normal">Formato normal (scroll vertical)</option>
                  <option value="webtoon">Formato Webtoon (rolagem horizontal)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm text-white/80 mb-2">Método de troca de página</label>
                <select
                  value={settings.pageTurningMethod}
                  onChange={(e) => {
                    const methods: "touchCorners" | "volumeButtons" | "both" = 
                      settings.pageTurningMethod === "both" ? "touchCorners" : 
                      settings.pageTurningMethod === "touchCorners" ? "volumeButtons" : "both";
                    togglePageTurningMethod();
                  }}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
                >
                  <option value="touchCorners">Toque nos cantos</option>
                  <option value="volumeButtons">Botões de volume</option>
                  <option value="both">Ambas as opções</option>
                </select>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowReadingSettings(false)}
                className="rounded-full bg-white/10 px-4 py-2 text-sm text-muted-foreground transition"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-2 py-5">
        {isFetching && <p className="px-2 text-sm text-muted-foreground">Carregando páginas...</p>}

        {isError && (
          <div className="mx-2 rounded-2xl border border-white/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Não foi possível carregar este capítulo. Ele pode ter sido removido da fonte.
            </p>
            <button
              onClick={() => refetch()}
              className="mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {data?.externalUrl && (
          <div className="mx-2 rounded-2xl border border-white/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Este capítulo é publicado oficialmente em outro site.
            </p>
            <a
              href={data.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
            >
              <ExternalLink className="h-4 w-4" />
              Ler no site oficial
            </a>
          </div>
        )}

        <div className={settings.gap ? "flex flex-col gap-2" : "flex flex-col"} dir={readingDirection}>
          {(data?.pages ?? []).map((src, pageIndex) => (
            <img
              key={`${chapterId}-${pageIndex}`}
              src={src}
              alt={`Página ${pageIndex + 1}`}
              loading={pageIndex < 2 ? "eager" : "lazy"}
              className={settings.fit === "full" ? "mx-auto h-screen w-auto" : "w-full"}
            />
          ))}
        </div>

        <nav className="mt-8 flex items-center justify-between gap-3 px-2 pb-4">
          <button
            disabled={!previous}
            onClick={() => previous && go(previous.id)}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 px-4 py-2 text-sm transition hover:bg-white/5 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>
          <button
            disabled={!next}
            onClick={() => next && go(next.id)}
            className="inline-flex items-center gap-1 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition:hover:brightness-110 disabled:opacity-40"
          >
            Próximo
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>

        <section className="mx-2 mb-12 rounded-2xl bg-card p-4 ring-1 ring-white/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">Capítulos</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {isLoadingChapters ? "Carregando lista..." : `${list.length} capítulos disponíveis`}
              </p>
            </div>
            {list.length > 0 && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Ir para
                <select
                  value={chapterId}
                  onChange={(event) => go(event.target.value)}
                  className="max-w-[14rem] rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-foreground"
                >
                  {list.map((chapter) => (
                    <option key={chapter.id} value={chapter.id}>
                      {chapter.volume ? `Vol. ${chapter.volume} · ` : ""}Cap.{" "}
                      {chapter.chapter ?? "?"}
                      {chapter.title ? ` — ${chapter.title}` : ""} ({langLabel(chapter.language)})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {chaptersError && (
            <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
              Não foi possível carregar a lista de capítulos.
              <button
                onClick={() => refetchChapters()}
                className="font-semibold text-primary hover:underline"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {current && (
            <p className="mt-3 text-xs text-muted-foreground">
              Você está no capítulo {current.chapter ?? "?"}
              {` · ${langLabel(current.language)}`}
              {current.group ? ` · ${current.group}` : ""}
              {(data?.pageCount ?? (current.pages > 1 ? current.pages : 0)) > 0
                ? ` · ${data?.pageCount ?? current.pages} páginas`
                : ""}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
