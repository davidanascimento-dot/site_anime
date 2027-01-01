import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRightLeft,
  BookOpen,
  ChevronLeft,
  ExternalLink,
  ScrollText,
  X,
} from "lucide-react";
import { getChapterPages, getChapters } from "@/lib/manga.functions";
import { saveProgress, useSettings, type ReadingMode } from "@/lib/local-store";
import { languageBadge } from "@/lib/format";
import { AiBubble } from "@/components/AiBubble";

function langLabel(language: string): string {
  if (language === "pt-br") return "PT-BR";
  if (language === "pt") return "PT";
  if (language === "en") return "EN";
  if (language === "es" || language === "es-la") return "ES";
  return language.toUpperCase();
}

const MODE_OPTIONS: Array<{
  id: ReadingMode;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "standard", label: "Padrão", Icon: BookOpen },
  { id: "rtl", label: "Direita para esquerda", Icon: ArrowRightLeft },
  { id: "webtoon", label: "Webtoon", Icon: ScrollText },
];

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
});

function Reader() {
  const { chapterId } = Route.useParams();
  const { m, cover, title } = Route.useSearch();
  const navigate = useNavigate();
  const { settings, update } = useSettings();
  const fetchPages = useServerFn(getChapterPages);
  const fetchChapters = useServerFn(getChapters);

  const [modeOpen, setModeOpen] = useState(false);
  const [draftMode, setDraftMode] = useState<ReadingMode>(settings.readingMode);
  const [pageIndex, setPageIndex] = useState(0);
  const [turnDirection, setTurnDirection] = useState<1 | -1>(1);
  const pagerRef = useRef<HTMLDivElement | null>(null);
  const pageImageRef = useRef<HTMLImageElement | null>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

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
  const pages = data?.pages ?? [];

  const isPaged = settings.readingMode === "rtl";
  const activePage = pages.length > 0 ? Math.min(pageIndex, pages.length - 1) : 0;
  const verticalGap = settings.readingMode === "standard" ? settings.gap : false;
  const verticalImgClass =
    settings.readingMode === "webtoon"
      ? "w-full"
      : settings.fit === "full"
        ? "mx-auto h-screen w-auto"
        : "w-full";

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
    setPageIndex(0);
  }, [chapterId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
        return;
      }
      if (!isPaged) {
        if (event.key === "ArrowLeft" && previous) {
          event.preventDefault();
          go(previous.id);
        }
        if (event.key === "ArrowRight" && next) {
          event.preventDefault();
          go(next.id);
        }
        return;
      }
      // Leitura página a página: setas/roda seguem o fluxo normal da história
      // (avançar = direita/baixo), inclusive no modo "Direita para esquerda".
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(event.key)) {
        event.preventDefault();
        turnPage(1);
      }
      if (["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) {
        event.preventDefault();
        turnPage(-1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // No PC, a roda do mouse vira troca de página no modo horizontal.
  useEffect(() => {
    if (!isPaged) return;
    const el = pagerRef.current;
    if (!el) return;

    let lastTurn = 0;
    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      const now = Date.now();
      if (now - lastTurn < 350) return;
      lastTurn = now;
      turnPage(event.deltaY > 0 ? 1 : -1);
    }

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [isPaged, pageIndex, pages.length, previous, next]);

  // Pré-carrega as páginas vizinhas para a troca ser instantânea: quando você
  // avança, a imagem já está no cache do navegador.
  useEffect(() => {
    if (!isPaged || pages.length === 0) return;
    const targets = [pageIndex + 1, pageIndex + 2, pageIndex + 3, pageIndex - 1].filter(
      (target) => target >= 0 && target < pages.length,
    );
    for (const target of targets) {
      const image = new Image();
      image.decoding = "async";
      image.src = pages[target] as string;
    }
  }, [isPaged, pageIndex, pages]);

  // Anima a página que entra: no fluxo normal ela vem da direita para a
  // esquerda, exatamente como virar a página de um mangá.
  useEffect(() => {
    if (!isPaged) return;
    const image = pageImageRef.current;
    if (!image || typeof image.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const offset = turnDirection === 1 ? 26 : -26;
    const animation = image.animate(
      [
        { transform: `translateX(${offset}px)`, opacity: 0.35 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      { duration: 170, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" },
    );
    return () => animation.cancel();
  }, [pageIndex, turnDirection, isPaged]);

  useEffect(() => {
    if (!modeOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setModeOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modeOpen]);

  function go(id: string) {
    navigate({ to: "/read/$chapterId", params: { chapterId: id }, search: { m: mangaId, cover, title } });
  }

  /** delta +1 = próxima página. A troca é feita por índice, sem depender do
   *  comportamento de rolagem RTL do navegador (que abria na página errada). */
  function turnPage(delta: 1 | -1) {
    if (!isPaged || pages.length === 0) return;
    const target = pageIndex + delta;
    if (target < 0) {
      if (previous) go(previous.id);
      return;
    }
    if (target >= pages.length) {
      if (next) go(next.id);
      return;
    }
    setTurnDirection(delta);
    setPageIndex(target);
  }

  function openMode() {
    setDraftMode(settings.readingMode);
    setModeOpen(true);
  }

  function applyMode() {
    update({ readingMode: draftMode });
    setModeOpen(false);
  }

  // Clique/toque nas laterais troca de página, sem botões visíveis.
  // Fluxo normal de leitura: lado direito = próxima, lado esquerdo = anterior.
  function handlePagerClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!isPaged) return;
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    if (x > rect.width * 0.6) turnPage(1);
    else if (x < rect.width * 0.4) turnPage(-1);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!isPaged) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    swipeRef.current = { x: event.clientX, y: event.clientY };
    suppressClickRef.current = false;
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (!isPaged) return;
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // Só considera arraste horizontal de verdade; toque curto vira clique.
    if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy)) return;
    suppressClickRef.current = true;
    turnPage(dx < 0 ? 1 : -1);
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link
            to="/manga/$id"
            params={{ id: mangaId ?? "" }}
            disabled={!mangaId}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/5 px-3 py-2 text-xs font-semibold text-foreground/80 transition hover:bg-white/10"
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
          <span className="w-9 shrink-0" />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-2 pb-28 pt-5">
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

        {pages.length > 0 &&
          (isPaged ? (
            <>
              <div
                ref={pagerRef}
                onClick={handlePagerClick}
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerCancel={() => {
                  swipeRef.current = null;
                }}
                className="relative flex h-[calc(100dvh-8rem)] touch-pan-y select-none items-center justify-center overflow-hidden"
              >
                <img
                  key={`${chapterId}-${activePage}`}
                  ref={pageImageRef}
                  src={pages[activePage]}
                  alt={`Página ${activePage + 1}`}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  draggable={false}
                  className="max-h-full max-w-full select-none object-contain"
                />
              </div>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Página {activePage + 1} de {pages.length}
                <span className="hidden sm:inline">
                  {" · "}clique nas laterais, arraste ou use ← →
                </span>
              </p>
            </>
          ) : (
            <div className={`flex flex-col ${verticalGap ? "gap-2" : "gap-0"}`}>
              {pages.map((src, pageIdx) => (
                <img
                  key={`${chapterId}-${pageIdx}`}
                  src={src}
                  alt={`Página ${pageIdx + 1}`}
                  loading={pageIdx < 2 ? "eager" : "lazy"}
                  decoding="async"
                  fetchPriority={pageIdx === 0 ? "high" : "auto"}
                  className={verticalImgClass}
                />
              ))}
            </div>
          ))}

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
              {languageBadge(current.language) ? ` · ${languageBadge(current.language)}` : ""}
              {current.group ? ` · ${current.group}` : ""}
              {(data?.pageCount ?? (current.pages > 1 ? current.pages : 0)) > 0
                ? ` · ${data?.pageCount ?? current.pages} páginas`
                : ""}
            </p>
          )}

          {(previous || next) && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/5 pt-3 text-xs font-semibold">
              {previous ? (
                <button
                  type="button"
                  onClick={() => go(previous.id)}
                  className="text-muted-foreground transition hover:text-foreground"
                >
                  ← Cap. anterior
                </button>
              ) : (
                <span />
              )}
              {next ? (
                <button
                  type="button"
                  onClick={() => go(next.id)}
                  className="text-primary transition hover:brightness-110"
                >
                  Próximo capítulo →
                </button>
              ) : null}
            </div>
          )}
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/5 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 pb-[max(0.7rem,env(safe-area-inset-bottom))] pt-2">
          <button
            type="button"
            onClick={openMode}
            aria-label="Modo de leitura"
            className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-foreground/80 transition hover:bg-white/5"
          >
            <BookOpen className="h-5 w-5" />
            <span className="hidden sm:inline">Modo de leitura</span>
          </button>
          <span className="text-xs text-muted-foreground">
            {isPaged && pages.length > 0
              ? `${activePage + 1} / ${pages.length}`
              : data?.chapter
                ? `Cap. ${data.chapter}`
                : ""}
          </span>
        </div>
      </div>

      {modeOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5 backdrop-blur-sm"
          onClick={() => setModeOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Modo de leitura"
            className="w-full max-w-sm rounded-3xl bg-[#1b1b1b] p-5 ring-1 ring-white/10"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-2xl font-semibold text-white">Modo de leitura</h2>
              <button
                type="button"
                onClick={() => setModeOpen(false)}
                aria-label="Fechar"
                className="rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-3">
              {MODE_OPTIONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDraftMode(id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-4 text-left transition ${
                    draftMode === id
                      ? "border-white bg-white/5 text-white"
                      : "border-white/10 text-white/80 hover:bg-white/5"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-sm font-semibold">{label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={applyMode}
              className="mt-6 w-full rounded-2xl bg-[#e7e3e3] px-4 py-3 text-sm font-bold text-black transition hover:brightness-95"
            >
              Aplicar
            </button>
          </div>
        </div>
      ) : null}

      <AiBubble mangaId={mangaId ?? ""} chapterId={chapterId ?? ""} />
    </div>
  );
}
