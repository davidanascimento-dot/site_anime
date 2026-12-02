import { createFileRoute, Link } from "@tanstack/react-router";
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
import { useDebounced } from "@/components/MangaBrowser";

export const Route = createFileRoute("/animes")({
  head: () => ({
    meta: [
      { title: "Animes por categoria — MangaHub" },
      {
        name: "description",
        content:
          "Descubra animes do Livre ao +18 com filtros por gênero, ano, temporada e formato. Veja episódios, sinopse, estúdio e onde assistir oficialmente.",
      },
      { property: "og:title", content: "Animes — MangaHub" },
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
  { id: "livre", label: "Livre (L)", rating: "g" },
  { id: "leve", label: "Leve (12+)", rating: "pg13" },
  { id: "adulto", label: "Adulto (16+)", rating: "r17" },
  { id: "mais18", label: "+18", rating: "rx" },
  { id: "todos", label: "Todos", rating: "" },
];

const YEARS = Array.from({ length: 30 }, (_, i) => new Date().getFullYear() + 1 - i);

const selectClass =
  "rounded-full border border-input bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground outline-none focus:ring-2 focus:ring-ring";

function AnimesPage() {
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [cat, setCat] = useState(CATEGORIES[0] ?? { id: "livre", label: "Livre (L)", rating: "g" });
  const [genre, setGenre] = useState("");
  const [year, setYear] = useState(0);
  const [season, setSeason] = useState("");
  const [format, setFormat] = useState("");
  const [status, setStatus] = useState("");
  const query = useDebounced(term);
  const search = useServerFn(searchAnime);

  useEffect(() => setPage(1), [query, cat, genre, year, season, format, status]);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["animes", query, page, cat.id, genre, year, season, format, status],
    queryFn: () =>
      search({ data: { query, page, rating: cat.rating, genre, year, season, format, status } }),
    placeholderData: keepPreviousData,
  });

  const items = data?.items ?? [];
  const hasFilters = Boolean(query || genre || year || season || format || status);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <Link to="/" className="text-lg font-black tracking-tight">
            Manga<span className="text-primary">Hub</span>
          </Link>
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Buscar qualquer anime..."
            aria-label="Buscar anime"
            className="flex-1 rounded-full border border-input bg-secondary px-5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <h1 className="text-3xl font-black">Animes</h1>

        <div className="my-5 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                cat.id === c.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
                setTerm("");
                setGenre("");
                setYear(0);
                setSeason("");
                setFormat("");
                setStatus("");
                setCat(CATEGORIES[0] ?? { id: "livre", label: "Livre (L)", rating: "g" });
              }}
              className="rounded-full border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent"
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
          <div className="mt-6 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-6 text-sm">
            <p className="font-semibold">Não foi possível carregar os animes.</p>
            <p className="mt-1 text-muted-foreground">
              {error instanceof Error ? error.message : "Tente novamente em instantes."}
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {items.map((a) => (
              <AnimeCard key={a.id} anime={a} />
            ))}
            {!items.length && !isFetching && (
              <p className="col-span-full text-sm text-muted-foreground">
                Nenhum anime encontrado. Tente outro nome ou remova filtros.
              </p>
            )}
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-md border border-input px-4 py-2 text-sm disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-sm text-muted-foreground">Página {page}</span>
          <button
            disabled={!data?.hasNext}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-md border border-input px-4 py-2 text-sm disabled:opacity-40"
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
    <Link
      to="/anime/$id"
      params={{ id: String(anime.id) }}
      className="group block overflow-hidden rounded-xl border border-border/60 bg-card transition hover:-translate-y-1 hover:border-primary/60"
    >
      <div className="aspect-[2/3] w-full overflow-hidden bg-muted">
        {anime.cover && (
          <img
            src={anime.cover}
            alt={`Capa de ${anime.title}`}
            loading="lazy"
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        )}
      </div>
      <div className="p-2.5">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">{anime.title}</p>
        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
          {anime.year ?? "—"}
          {anime.episodes ? ` · ${anime.episodes} eps` : ""}
          {anime.format ? ` · ${anime.format}` : ""}
        </p>
      </div>
    </Link>
  );
}
