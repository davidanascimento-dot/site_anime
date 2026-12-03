import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  searchAnime,
  type AnimeSummary,
  ANIME_GENRES,
  ANIME_FORMATS,
  ANIME_SEASONS,
  ANIME_STATUS_OPTIONS,
} from "@/lib/anime.functions";
import { BottomNav } from "@/components/BottomNav";
import { AppHeader } from "@/components/AppHeader";
import { PosterCard, PosterSkeleton } from "@/components/MediaCards";
import { useDebounced } from "@/components/MangaBrowser";

export const Route = createFileRoute("/animes")({
  validateSearch: (search: Record<string, unknown>): { q?: string | undefined } => ({
    q: typeof search["q"] === "string" && search["q"].trim() ? search["q"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Animes — Tomato" },
      {
        name: "description",
        content:
          "Descubra animes com filtros por gênero, ano, temporada e formato. Veja episódios, sinopse, estúdio e onde assistir oficialmente.",
      },
      { property: "og:title", content: "Animes — Tomato" },
      {
        property: "og:description",
        content: "Catálogo de animes com filtros, ficha completa e serviços oficiais.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnimesPage,
});

const CATEGORIES = [
  { id: "livre", label: "Livre", rating: "g" },
  { id: "leve", label: "Leve (12+)", rating: "pg13" },
  { id: "adulto", label: "Adulto (16+)", rating: "r17" },
  { id: "mais18", label: "+18", rating: "rx" },
  { id: "todos", label: "Todos", rating: "" },
];

const YEARS = Array.from({ length: 30 }, (_, i) => new Date().getFullYear() + 1 - i);

const selectClass =
  "shrink-0 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-foreground/80 outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30";

function AnimesPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();
  const [term, setTerm] = useState(q ?? "");
  const [page, setPage] = useState(1);
  const [cat, setCat] = useState(CATEGORIES[0] ?? { id: "livre", label: "Livre", rating: "g" });
  const [genre, setGenre] = useState("");
  const [year, setYear] = useState(0);
  const [season, setSeason] = useState("");
  const [format, setFormat] = useState("");
  const [status, setStatus] = useState("");
  const query = useDebounced(term);
  const search = useServerFn(searchAnime);

  useEffect(() => {
    setTerm(q ?? "");
  }, [q]);

  useEffect(() => setPage(1), [query, cat, genre, year, season, format, status]);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["animes", query, page, cat.id, genre, year, season, format, status],
    queryFn: () =>
      search({ data: { query, page, rating: cat.rating, genre, year, season, format, status } }),
    placeholderData: keepPreviousData,
  });

  const items = data?.items ?? [];
  const hasFilters = Boolean(query || genre || year || season || format || status);

  function change(value: string) {
    setTerm(value);
    navigate({
      to: "/animes",
      search: { q: value.trim() ? value : undefined },
      replace: true,
    });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader
        search={{
          value: term,
          onChange: change,
          onSubmit: change,
          placeholder: "Buscar qualquer anime...",
        }}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5">
        <h1 className="text-3xl font-black tracking-tight">Animes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Filtre por gênero, ano e temporada para achar o próximo episódio.
        </p>

        <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
                cat.id === c.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-white/5 text-foreground/70 hover:bg-white/10"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            aria-label="Filtrar por gênero"
            className={selectClass}
          >
            <option value="">Gênero</option>
            {ANIME_GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            value={year || ""}
            onChange={(e) => setYear(Number(e.target.value) || 0)}
            aria-label="Filtrar por ano"
            className={selectClass}
          >
            <option value="">Ano</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={season}
            onChange={(e) => setSeason(e.target.value)}
            aria-label="Filtrar por temporada"
            className={selectClass}
          >
            <option value="">Temporada</option>
            {ANIME_SEASONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            aria-label="Filtrar por formato"
            className={selectClass}
          >
            <option value="">Formato</option>
            {ANIME_FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filtrar por status"
            className={selectClass}
          >
            <option value="">Status</option>
            {ANIME_STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {hasFilters && (
            <button
              onClick={() => {
                change("");
                setGenre("");
                setYear(0);
                setSeason("");
                setFormat("");
                setStatus("");
                setCat(CATEGORIES[0] ?? { id: "livre", label: "Livre", rating: "g" });
              }}
              className="shrink-0 rounded-full border border-white/10 px-3.5 py-2 text-xs font-medium transition hover:bg-white/5"
            >
              Limpar filtros
            </button>
          )}
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          {query ? `Resultados para "${query}"` : `Populares · ${cat.label}`}
          {isFetching ? " · carregando..." : ""}
        </p>

        {isError ? (
          <div className="mt-6 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-sm">
            <p className="font-semibold">Não foi possível carregar os animes.</p>
            <p className="mt-1 text-muted-foreground">
              {error instanceof Error ? error.message : "Tente novamente em instantes."}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {items.map((a) => (
              <AnimeCard key={a.id} anime={a} />
            ))}
            {!items.length && isFetching ? <PosterSkeleton count={9} /> : null}
            {!items.length && !isFetching && (
              <p className="col-span-full rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-muted-foreground">
                Nenhum anime encontrado. Tente outro nome ou remova filtros.
              </p>
            )}
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5 disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-sm text-muted-foreground">Página {page}</span>
          <button
            disabled={!data?.hasNext}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5 disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}

export function AnimeCard({ anime }: { anime: AnimeSummary }) {
  return (
    <PosterCard
      fluid
      kind="anime"
      id={String(anime.id)}
      title={anime.title}
      cover={anime.cover}
      subtitle={[anime.year, anime.episodes ? `${anime.episodes} eps` : anime.format]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}
