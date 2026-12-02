import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { searchManga, type MangaSummary } from "@/lib/manga.functions";

export const MANGA_CATEGORIES = [
  { id: "livre", label: "Livre (L)", ratings: ["safe"] },
  { id: "leve", label: "Leve (12+)", ratings: ["suggestive"] },
  { id: "adulto", label: "Adulto (16+)", ratings: ["erotica"] },
  { id: "todos", label: "Todos", ratings: ["safe", "suggestive", "erotica"] },
];

/** Mesma categoria padrão na home e na listagem, para a busca não mudar de resultado. */
export const DEFAULT_MANGA_CATEGORY = MANGA_CATEGORIES[MANGA_CATEGORIES.length - 1]!;

export function useDebounced(value: string, delay = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function MangaBrowser({ term }: { term: string }) {
  const [page, setPage] = useState(0);
  const [cat, setCat] = useState(DEFAULT_MANGA_CATEGORY);
  const query = useDebounced(term);
  const search = useServerFn(searchManga);

  useEffect(() => setPage(0), [query, cat]);

  const limit = 24;
  const { data, isFetching } = useQuery({
    queryKey: ["search", query, page, cat.id],
    queryFn: () => search({ data: { query, offset: page * limit, limit, ratings: cat.ratings } }),
    placeholderData: keepPreviousData,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  return (
    <section>
      <div className="mb-5 flex flex-wrap gap-2">
        {MANGA_CATEGORIES.map((c) => (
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

      <h2 className="text-2xl font-bold sm:text-3xl">
        {query ? `Resultados para "${query}"` : `Populares · ${cat.label}`}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {total.toLocaleString("pt-BR")} obras encontradas{isFetching ? " · carregando..." : ""}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((m) => (
          <MangaCard key={m.id} manga={m} />
        ))}
        {!items.length && !isFetching && (
          <p className="col-span-full text-sm text-muted-foreground">
            Nenhum resultado. Tente outro nome.
          </p>
        )}
      </div>

      {total > limit && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-md border border-input px-4 py-2 text-sm disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-sm text-muted-foreground">Página {page + 1}</span>
          <button
            disabled={(page + 1) * limit >= total}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-md border border-input px-4 py-2 text-sm disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      )}
    </section>
  );
}

export function MangaCard({ manga }: { manga: MangaSummary }) {
  return (
    <Link
      to="/manga/$id"
      params={{ id: manga.id }}
      className="group block overflow-hidden rounded-xl border border-border/60 bg-card transition hover:-translate-y-1 hover:border-primary/60"
    >
      <div className="aspect-[2/3] w-full overflow-hidden bg-muted">
        {manga.cover ? (
          <img
            src={manga.cover}
            alt={`Capa de ${manga.title}`}
            loading="lazy"
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            sem capa
          </div>
        )}
      </div>
      <div className="p-2.5">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">{manga.title}</p>
        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
          {manga.authors[0] ?? "Autor desconhecido"}
          {manga.year ? ` · ${manga.year}` : ""}
        </p>
      </div>
    </Link>
  );
}
