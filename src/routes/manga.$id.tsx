import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  ExternalLink,
  Heart,
  MessageCircle,
  Play,
  Search,
} from "lucide-react";
import { getManga, getChapters } from "@/lib/manga.functions";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { useFavorites, useProgress } from "@/lib/local-store";
import { isPortuguese, languageBadge, timeAgo, cleanDescription, estimateNextChapterDate } from "@/lib/format";

export const Route = createFileRoute("/manga/$id")({
  head: () => ({
    meta: [
      { title: "Detalhes do mangá — Tomato" },
      {
        name: "description",
        content: "Ficha completa do mangá: autor, artista, ano, status, gêneros e capítulos.",
      },
      { property: "og:title", content: "Detalhes do mangá — Tomato" },
      {
        property: "og:description",
        content: "Ficha completa do mangá e lista de capítulos para leitura.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MangaPage,
});

type Tab = "details" | "chapters";

function MangaPage() {
  const { id } = Route.useParams();
  const fetchManga = useServerFn(getManga);
  const fetchChapters = useServerFn(getChapters);
  const progress = useProgress();
  const { isFavorite, toggle } = useFavorites();

  const [tab, setTab] = useState<Tab>("details");
  const [filter, setFilter] = useState("");
  const [descending, setDescending] = useState(true);
  const [visible, setVisible] = useState(120);
  const [expanded, setExpanded] = useState(false);

  const { data: manga } = useQuery({
    queryKey: ["manga", id],
    queryFn: () => fetchManga({ data: { id } }),
  });
  const {
    data: chapters,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["chapters", id, "portuguese", "v2"],
    queryFn: () => fetchChapters({ data: { id } }),
    staleTime: 300_000,
  });

  const items = useMemo(() => chapters?.items ?? [], [chapters]);

  const filtered = useMemo(() => {
    const term = filter.trim().toLowerCase();
    const list = term
      ? items.filter((chapter) => {
          const haystack = `${chapter.chapter ?? ""} ${chapter.title ?? ""} ${chapter.volume ?? ""} ${chapter.group ?? ""}`;
          return haystack.toLowerCase().includes(term);
        })
      : items;
    return descending ? [...list].reverse() : list;
  }, [items, filter, descending]);

  const shown = filtered.slice(0, visible);
  const lastChapter = [...items].reverse().find((chapter) => chapter.chapter)?.chapter;
  const firstChapter = items.find((chapter) => chapter.pages > 0) ?? items[0] ?? null;

  const saved = progress.find((entry) => entry.kind === "manga" && entry.id === id);
  const continueChapter = saved ? items.find((chapter) => saved.href.includes(chapter.id)) : null;
  const favoriteActive = manga ? isFavorite("manga", id) : false;
  const description = cleanDescription(manga?.description);
  const isLongDescription = description.length > 320;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader back={{ to: "/mangas", label: "Mangás" }} title={manga?.title ?? "Mangá"} />

      <main className="mx-auto max-w-3xl pb-10">
        {!manga ? (
          <div className="px-4 py-10 text-sm text-muted-foreground">Carregando obra...</div>
        ) : (
          <>
            <section className="relative overflow-hidden px-4 pb-6 pt-6">
              <div className="pointer-events-none absolute inset-0">
                {manga.cover ? (
                  <img
                    src={manga.cover}
                    alt=""
                    className="h-full w-full scale-125 object-cover opacity-30 blur-3xl"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/70 to-background" />
              </div>

              <div className="relative flex flex-col items-center text-center">
                <div className="h-52 w-36 overflow-hidden rounded-2xl bg-muted shadow-2xl shadow-black/50 ring-1 ring-white/10">
                  {manga.cover ? (
                    <img
                      src={manga.cover}
                      alt={`Capa de ${manga.title}`}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>

                <h1 className="mt-4 line-clamp-2 text-2xl font-black tracking-tight">
                  {manga.title}
                </h1>
                {manga.altTitle ? (
                  <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{manga.altTitle}</p>
                ) : null}

                <div className="mt-5 flex items-center justify-center gap-7">
                  <Stat value={chapters?.total ? String(chapters.total) : "—"} label="Capítulos" />
                  <Stat value="0" label="Comentários" />
                  <button
                    onClick={() =>
                      toggle({
                        kind: "manga",
                        id,
                        title: manga.title,
                        cover: manga.cover,
                        subtitle: manga.authors[0] ?? null,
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
                  {continueChapter ? (
                    <Link
                      to="/read/$chapterId"
                      params={{ chapterId: continueChapter.id }}
                      search={{ m: id, cover: manga.cover ?? undefined, title: manga.title }}
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Continuar
                    </Link>
                  ) : firstChapter ? (
                    <Link
                      to="/read/$chapterId"
                      params={{ chapterId: firstChapter.id }}
                      search={{ m: id, cover: manga.cover ?? undefined, title: manga.title }}
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Ler agora
                    </Link>
                  ) : null}
                  {continueChapter ? (
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      Capítulo {continueChapter.chapter ?? "?"}
                    </p>
                  ) : null}
                </div>
              </div>
            </section>

            <div className="no-scrollbar -mt-1 flex gap-2 overflow-x-auto px-4 pb-3">
              {manga.tags.slice(0, 14).map((tag) => (
                <span
                  key={tag}
                  className="shrink-0 rounded-full bg-white/5 px-3 py-1.5 text-xs font-medium text-foreground/80 ring-1 ring-white/5"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="sticky top-[65px] z-30 flex border-b border-white/5 bg-background/90 px-4 backdrop-blur-xl">
              <TabButton active={tab === "details"} onClick={() => setTab("details")}>
                Detalhes
              </TabButton>
              <TabButton active={tab === "chapters"} onClick={() => setTab("chapters")}>
                Capítulos{chapters ? ` (${chapters.total})` : ""}
              </TabButton>
            </div>

            {tab === "details" ? (
              <section className="px-4 py-5">
                <p
                  className={`whitespace-pre-line text-sm leading-relaxed text-muted-foreground ${
                    expanded ? "" : "line-clamp-5"
                  }`}
                >
                  {description || "Sem sinopse disponível."}
                </p>
                {isLongDescription ? (
                  <button
                    onClick={() => setExpanded((value) => !value)}
                    className="mt-2 text-xs font-semibold text-primary"
                  >
                    {expanded ? "Ver menos" : "Ver mais"}
                  </button>
                ) : null}

                <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
                  <Info label="Autor" value={manga.authors.join(", ")} />
                  <Info label="Arte" value={manga.artists.join(", ")} />
                  <Info label="Ano" value={manga.year ? String(manga.year) : ""} />
                  <Info label="Status" value={manga.status ?? ""} />
                  <Info label="Público" value={manga.demographic ?? ""} />
                  <Info
                    label="Último capítulo"
                    value={lastChapter ? String(lastChapter) : ""}
                  />
                </dl>

                {/* Notificação de próximo capítulo */}
                {items.length > 0 ? (
                  <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-4">
                    <div className="flex items-start gap-3">
                      <div className="h-8 w-8 shrink-0 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
                        ?
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-primary">Próximo capítulo</h3>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {(() => {
                            // Encontra o capítulo com o número mais alto
                            const numbered = items
                              .map((c) => ({ ...c, num: Number((c.chapter ?? "0").replace(/\D/g, "")) || 0 }))
                              .sort((a, b) => b.num - a.num);
                            const lastChapter = numbered[0];
                            if (!lastChapter) return "";
                            const est = estimateNextChapterDate(numbered);

                            if (!est) {
                              return `Último lançamento: Cap. ${lastChapter.num} — ${timeAgo(lastChapter.publishedAt ?? "")}`.replace(" há", "");
                            }
                            if (est.daysAhead <= 0) {
                              return `Cap. ${lastChapter.num + 1} pode sair a qualquer momento. Último: Cap. ${lastChapter.num} (${timeAgo(lastChapter.publishedAt ?? "")})`;
                            }
                            return `Previsão: Cap. ${lastChapter.num + 1} por volta de ${est.estimatedDate} (${est.daysAhead} dias). Último: Cap. ${lastChapter.num} (${timeAgo(lastChapter.publishedAt ?? "")})`;
                          })()}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}

                <a
                  href={`https://mangadex.org/title/${id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5"
                >
                  <ExternalLink className="h-4 w-4" />
                  Ver na fonte
                </a>
              </section>
            ) : (
              <section className="px-4 py-5">
                {chapters && chapters.coverage.ratio < 0.5 && (chapters.coverage.max ?? 0) >= 50 ? (
                  <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
                    <p className="font-semibold text-amber-200">Ainda faltam capítulos desta obra.</p>
                    <p className="mt-1 text-muted-foreground">
                      Encontramos {chapters.total} capítulos somando português, inglês e espanhol. A
                      numeração vai até o capítulo {chapters.coverage.max}; os que faltam não estão
                      disponíveis em nenhuma das fontes — não é um erro do leitor.
                    </p>
                    <a
                      href={`https://mangadex.org/title/${id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Conferir na MangaDex <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ) : chapters?.gaps.length ? (
                  <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
                    <p className="font-semibold text-amber-200">Faltam alguns capítulos.</p>
                    <p className="mt-1 text-muted-foreground">
                      Faltam os capítulos{" "}
                      {chapters.gaps
                        .map((gap) => (gap.from === gap.to ? gap.from : `${gap.from}–${gap.to}`))
                        .join(", ")}
                      . Eles não estão disponíveis em português, inglês ou espanhol nas fontes —
                      não é um erro do leitor.
                    </p>
                    <a
                      href={`https://mangadex.org/title/${id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Conferir na MangaDex <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ) : null}

                {chapters?.truncated && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    A fonte limitou a lista. A contagem corresponde aos capítulos carregados.
                  </p>
                )}

                <div className="mt-4 flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={filter}
                      onChange={(event) => {
                        setFilter(event.target.value);
                        setVisible(120);
                      }}
                      placeholder="Filtrar capítulo..."
                      aria-label="Filtrar capítulos"
                      className="w-full rounded-full border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                  <button
                    onClick={() => setDescending((value) => !value)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-3 py-2 text-xs font-medium transition hover:bg-white/5"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    {descending ? "Recentes" : "Antigos"}
                  </button>
                </div>

                <ul className="mt-3 space-y-1">
                  {shown.map((chapter) => (
                    <li key={chapter.id}>
                      <Link
                        to="/read/$chapterId"
                        params={{ chapterId: chapter.id }}
                        search={{ m: id, cover: manga.cover ?? undefined, title: manga.title }}
                        className="flex items-center gap-3 rounded-2xl px-1.5 py-2.5 transition hover:bg-white/5"
                      >
                        <span
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold ${
                            isPortuguese(chapter.language)
                              ? "bg-teal/15 text-teal"
                              : "bg-primary/15 text-primary"
                          }`}
                        >
                          {chapter.chapter ?? "?"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            Capítulo {chapter.chapter ?? "?"}
                            {chapter.title ? ` · ${chapter.title}` : ""}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {[chapter.group, languageBadge(chapter.language)]
                              .filter(Boolean)
                              .join(" · ") || "Scan desconhecida"}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[11px] text-muted-foreground">
                            {timeAgo(chapter.publishedAt)}
                          </p>
                          <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted-foreground">
                            <MessageCircle className="h-3 w-3" />
                            {chapter.pages || "—"}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                  {!shown.length && (
                    <li className="px-2 py-8 text-sm text-muted-foreground">
                      {isFetching
                        ? "Carregando capítulos..."
                        : isError
                          ? "Não foi possível carregar os capítulos. Tente novamente."
                          : filter
                            ? "Nenhum capítulo corresponde ao filtro."
                            : "Nenhum capítulo disponível."}
                      {isError && (
                        <Button variant="outline" className="ml-3" onClick={() => refetch()}>
                          Tentar novamente
                        </Button>
                      )}
                    </li>
                  )}
                </ul>

                {visible < filtered.length && (
                  <div className="mt-4 flex justify-center">
                    <button
                      onClick={() => setVisible((value) => value + 120)}
                      className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5"
                    >
                      Mostrar mais ({filtered.length - visible} restantes)
                    </button>
                  </div>
                )}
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
