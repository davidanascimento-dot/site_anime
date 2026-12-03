import { useServerFn } from "@tanstack/react-start";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { searchManga, type MangaSummary } from "@/lib/manga.functions";
import { PosterCard, PosterSkeleton } from "@/components/MediaCards";

type MangaCategory = { id: string; label: string; ratings: string[] };

export const MANGA_CATEGORIES: MangaCategory[] = [
  { id: "livre", label: "Livre", ratings: ["safe"] },
  { id: "leve", label: "Livre e leve", ratings: ["safe", "suggestive"] },
  { id: "adulto", label: "Adulto (16+)", ratings: ["erotica"] },
  { id: "todos", label: "Todos", ratings: ["safe", "suggestive", "erotica"] },
];

/** Categoria padrão da home e do catálogo: nada de +18 logo de cara. */
export const DEFAULT_MANGA_CATEGORY = MANGA_CATEGORIES[1]!;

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
      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4">
        {MANGA_CATEGORIES.map((c) => (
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

      <p className="mb-4 text-sm text-muted-foreground">
        {total.toLocaleString("pt-BR")} obras
        {isFetching ? " · carregando..." : ""}
      </p>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {items.map((m) => (
          <PosterCard
            key={m.id}
            fluid
            kind="manga"
            id={m.id}
            title={m.title}
            cover={m.cover}
            subtitle={[m.authors[0], m.year].filter(Boolean).join(" · ")}
          />
        ))}
        {!items.length && isFetching ? <PosterSkeleton count={9} /> : null}
        {!items.length && !isFetching && (
          <p className="col-span-full rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-muted-foreground">
            Nenhum resultado. Tente outro nome ou outra categoria.
          </p>
        )}
      </div>

      {total > limit && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5 disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-sm text-muted-foreground">Página {page + 1}</span>
          <button
            disabled={(page + 1) * limit >= total}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5 disabled:opacity-40"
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
    <PosterCard
      fluid
      kind="manga"
      id={manga.id}
      title={manga.title}
      cover={manga.cover}
      subtitle={[manga.authors[0], manga.year].filter(Boolean).join(" · ")}
    />
  );
}
