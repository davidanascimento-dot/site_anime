import { useServerFn } from "@tanstack/react-start";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { searchManga, getCategoryCovers } from "@/lib/manga.functions";
import { PosterCard, PosterSkeleton } from "@/components/MediaCards";

type BrowseTab = "tudo" | "mangas";

type Category = {
  id: string;
  label: string;
  mangaGenre: string;
  animeGenre: string;
  color: string;
  initial: string;
};

const TABS: Array<{ id: BrowseTab; label: string }> = [
  { id: "tudo", label: "Tudo" },
  { id: "mangas", label: "Mangás" },
];

const CATEGORIES: Category[] = [
  {
    id: "aventura",
    label: "Aventura",
    mangaGenre: "Adventure",
    animeGenre: "Adventure",
    color: "#6B9ACD",
    initial: "A",
  },
  {
    id: "acao",
    label: "Ação",
    mangaGenre: "Action",
    animeGenre: "Action",
    color: "#355C72",
    initial: "A",
  },
  {
    id: "comedia",
    label: "Comédia",
    mangaGenre: "Comedy",
    animeGenre: "Comedy",
    color: "#AC3212",
    initial: "C",
  },
  {
    id: "dublado",
    label: "Dublado",
    mangaGenre: "",
    animeGenre: "",
    color: "#37985B",
    initial: "D",
  },
  {
    id: "drama",
    label: "Drama",
    mangaGenre: "Drama",
    animeGenre: "Drama",
    color: "#243449",
    initial: "D",
  },
  {
    id: "escolar",
    label: "Escolar",
    mangaGenre: "School Life",
    animeGenre: "Slice of Life",
    color: "#594C4A",
    initial: "E",
  },
  {
    id: "fantasia",
    label: "Fantasia",
    mangaGenre: "Fantasy",
    animeGenre: "Fantasy",
    color: "#F0781D",
    initial: "F",
  },
  {
    id: "romance",
    label: "Romance",
    mangaGenre: "Romance",
    animeGenre: "Romance",
    color: "#92909F",
    initial: "R",
  },
  {
    id: "slice-of-life",
    label: "Slice Of Life",
    mangaGenre: "Slice of Life",
    animeGenre: "Slice of Life",
    color: "#E987A5",
    initial: "S",
  },
  {
    id: "sobrenatural",
    label: "Sobrenatural",
    mangaGenre: "Supernatural",
    animeGenre: "Supernatural",
    color: "#918BB1",
    initial: "S",
  },
];

export function useDebounced(value: string, delay = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

const LIMIT = 24;

export function MangaBrowser({ term }: { term: string }) {
  const [tab, setTab] = useState<BrowseTab>("tudo");
  const [category, setCategory] = useState<Category | null>(null);
  const [page, setPage] = useState(0);

  const query = useDebounced(term);
  const searching = query.trim().length > 0;

  const fetchManga = useServerFn(searchManga);
  const fetchCategoryCovers = useServerFn(getCategoryCovers);

  const coversQuery = useQuery({
    queryKey: ["category-covers"],
    queryFn: () => fetchCategoryCovers({ data: {} }),
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    enabled: !searching && !category,
  });

  useEffect(() => {
    setCategory(null);
    setPage(0);
  }, [tab]);

  useEffect(() => {
    setPage(0);
  }, [query, category]);

  const mangaQuery = useQuery({
    queryKey: ["browse-manga", query, category?.id ?? "", page],
    queryFn: () =>
      fetchManga({
        data: {
          query,
          offset: page * LIMIT,
          limit: LIMIT,
          genres: category?.mangaGenre ? [category.mangaGenre] : [],
        },
      }),
    enabled: searching || category !== null,
    placeholderData: keepPreviousData,
  });

  const mangaTotal = mangaQuery.data?.total ?? 0;
  const mangaItems = mangaQuery.data?.items ?? [];
  const isFetching = mangaQuery.isFetching;

  const canPrevious = page > 0;
  const canNext = (page + 1) * LIMIT < mangaTotal;

  return (
    <section>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 rounded-full px-5 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-white text-black"
                  : "border border-white/15 text-foreground/70 hover:bg-white/10"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {!searching && !category ? (
        <div className="mt-7">
          <h2 className="text-3xl font-black tracking-tight">Categorias</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {CATEGORIES.map((item) => {
              const cover = coversQuery.data?.[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item)}
                  className="group relative block overflow-hidden rounded-xl ring-1 ring-white/10 transition hover:scale-[1.02]"
                  style={{ backgroundColor: item.color }}
                >
                  <div
                    className="relative aspect-[2/1] overflow-hidden rounded-xl p-0 flex items-center"
                    style={{ backgroundColor: item.color }}
                  >
                    {/* Gradiente de transição com blur entre a cor do fundo e a imagem */}
                    <span
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundImage: `linear-gradient(90deg, ${item.color}e6 0%, ${item.color}66 60%, transparent 100%)`,
                        backdropFilter: "blur(16px)",
                        WebkitBackdropFilter: "blur(16px)",
                      }}
                    />
                    {/* Blur extra na borda esquerda da imagem para suavizar a transição */}
                    <span
                      className="pointer-events-none absolute right-[40%] top-0 h-full w-[8%]"
                      style={{
                        background: `linear-gradient(90deg, transparent 0%, ${item.color}aa 100%)`,
                        backdropFilter: "blur(20px)",
                        WebkitBackdropFilter: "blur(20px)",
                      }}
                    />
                    {/* Box shadow com blur na borda da imagem */}
                    {cover ? (
                      <div
                        className="absolute right-0 top-0 h-full w-[55%] opacity-95 transition duration-300 group-hover:scale-105"
                        style={{
                          backgroundImage: `url(${cover})`,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                          clipPath: "polygon(40% 0, 100% 0, 100% 100%, 0 100%)",
                          boxShadow: "inset -20px 0 40px -10px rgba(0,0,0,0.6)",
                        }}
                      />
                    ) : null}
                    {/* Texto centralizado verticalmente à esquerda */}
                    <span className="relative z-10 pl-5 text-2xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                      {item.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex items-center gap-2">
            {category && !searching ? (
              <button
                type="button"
                onClick={() => setCategory(null)}
                className="-ml-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-foreground/70 transition hover:bg-white/5 hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
                Categorias
              </button>
            ) : null}
            <h2 className="text-2xl font-black tracking-tight">
              {searching ? `Resultados para "${query.trim()}"` : category?.label}
            </h2>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            {mangaTotal.toLocaleString("pt-BR")} obras
            {isFetching ? " · carregando..." : ""}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {mangaItems.map((manga) => (
              <PosterCard
                key={manga.id}
                fluid
                kind="manga"
                id={manga.id}
                title={manga.title}
                cover={manga.cover}
                subtitle={[manga.authors[0], manga.year].filter(Boolean).join(" · ")}
              />
            ))}

            {!mangaItems.length && isFetching ? (
              <PosterSkeleton count={8} />
            ) : null}

            {!mangaItems.length && !isFetching ? (
              <p className="col-span-full rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-muted-foreground">
                Nenhum resultado. Tente outro nome ou outra categoria.
              </p>
            ) : null}
          </div>

          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={!canPrevious}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5 disabled:opacity-40"
            >
              Anterior
            </button>
            <span className="text-sm text-muted-foreground">Página {page + 1}</span>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5 disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
