import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, ArrowUpDown, ExternalLink } from "lucide-react";
import { getManga, getChapters } from "@/lib/manga.functions";
import { Button } from "@/components/ui/button";
import { FavoriteButton } from "@/components/FavoriteButton";
import { useProgress } from "@/lib/local-store";

export const Route = createFileRoute("/manga/$id")({
  head: () => ({
    meta: [
      { title: "Detalhes da obra — MangaHub" },
      {
        name: "description",
        content: "Ficha completa do mangá: autor, artista, ano, status, gêneros e capítulos.",
      },
      { property: "og:title", content: "Detalhes da obra — MangaHub" },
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

function languageBadge(language: string): string | null {
  if (language === "pt-br" || language === "pt") return null;
  if (language === "en") return "EN";
  if (language === "es" || language === "es-la") return "ES";
  return language.toUpperCase();
}

function MangaPage() {
  const { id } = Route.useParams();
  const fetchManga = useServerFn(getManga);
  const fetchChapters = useServerFn(getChapters);
  const progress = useProgress();

  const [filter, setFilter] = useState("");
  const [descending, setDescending] = useState(false);
  const [visible, setVisible] = useState(120);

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

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 px-4 py-3">
        <div className="mx-auto max-w-5xl">
          <Link to="/mangas" className="text-sm text-muted-foreground hover:text-foreground">
            ← Voltar para a busca
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {!manga ? (
          <p className="text-sm text-muted-foreground">Carregando obra...</p>
        ) : (
          <>
            <div className="flex flex-col gap-6 sm:flex-row">
              <div className="w-44 shrink-0 overflow-hidden rounded-xl bg-muted">
                {manga.cover && (
                  <img
                    src={manga.cover}
                    alt={`Capa de ${manga.title}`}
                    className="w-full object-cover"
                  />
                )}
              </div>
              <div className="flex-1">
                <h1 className="text-2xl font-bold sm:text-3xl">{manga.title}</h1>
                {manga.altTitle && (
                  <p className="mt-1 text-sm text-muted-foreground">{manga.altTitle}</p>
                )}
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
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
                <div className="mt-4 flex flex-wrap gap-2">
                  {manga.tags.slice(0, 12).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {manga.description || "Sem sinopse disponível."}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {continueChapter ? (
                    <Link
                      to="/read/$chapterId"
                      params={{ chapterId: continueChapter.id }}
                      search={{ m: id }}
                      className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
                    >
                      Continuar cap. {continueChapter.chapter ?? ""}
                    </Link>
                  ) : firstChapter ? (
                    <Link
                      to="/read/$chapterId"
                      params={{ chapterId: firstChapter.id }}
                      search={{ m: id }}
                      className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
                    >
                      Ler primeiro capítulo
                    </Link>
                  ) : null}
                  <FavoriteButton
                    favorite={{
                      kind: "manga",
                      id,
                      title: manga.title,
                      cover: manga.cover,
                      subtitle: manga.authors[0] ?? null,
                    }}
                  />
                  <a
                    href={`https://mangadex.org/title/${id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Ver na fonte
                  </a>
                </div>
              </div>
            </div>

            <section className="mt-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold">
                  Capítulos{chapters ? ` (${chapters.total})` : ""}
                </h2>
              </div>

              {chapters && chapters.coverage.ratio < 0.5 && (chapters.coverage.max ?? 0) >= 50 ? (
                <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
                  <p className="font-semibold text-amber-200">
                    Ainda faltam capítulos desta obra.
                  </p>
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
                <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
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

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <div className="relative min-w-[12rem] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={filter}
                    onChange={(event) => {
                      setFilter(event.target.value);
                      setVisible(120);
                    }}
                    placeholder="Filtrar por capítulo, título ou scan..."
                    aria-label="Filtrar capítulos"
                    className="w-full rounded-full border border-input bg-secondary py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <button
                  onClick={() => setDescending((value) => !value)}
                  className="inline-flex items-center gap-2 rounded-full border border-input px-3 py-2 text-xs font-medium hover:bg-accent"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  {descending ? "Mais recentes" : "Mais antigos"}
                </button>
              </div>

              <ul className="mt-4 divide-y divide-border/60 rounded-xl border border-border/60">
                {shown.map((chapter) => (
                  <li key={chapter.id}>
                    <Link
                      to="/read/$chapterId"
                      params={{ chapterId: chapter.id }}
                      search={{ m: id }}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-accent"
                    >
                      <span className="font-medium">
                        {chapter.volume ? `Vol. ${chapter.volume} · ` : ""}Cap.{" "}
                        {chapter.chapter ?? "?"}
                        {chapter.title ? ` — ${chapter.title}` : ""}
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                        {chapter.externalUrl && !chapter.pages ? (
                          <span className="rounded-full bg-secondary px-2 py-0.5">oficial</span>
                        ) : null}
                        {languageBadge(chapter.language) ? (
                          <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold">
                            {languageBadge(chapter.language)}
                          </span>
                        ) : null}
                        {chapter.group ?? ""}
                      </span>
                    </Link>
                  </li>
                ))}
                {!shown.length && (
                  <li className="px-4 py-6 text-sm text-muted-foreground">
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
                    className="rounded-full border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
                  >
                    Mostrar mais ({filtered.length - visible} restantes)
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
