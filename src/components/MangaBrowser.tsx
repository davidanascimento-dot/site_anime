import { useServerFn } from "@tanstack/react-start";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { searchManga, getCategoryCovers } from "@/lib/manga.functions";
import { searchAnime } from "@/lib/anime.functions";
import { PosterCard, PosterSkeleton } from "@/components/MediaCards";

type BrowseTab = "tudo" | "animes" | "mangas";

type Category = {
  id: string;
  label: string;
  mangaGenre: string;
  animeGenre: string;
  gradient: string;
  initial: string;
};

const TABS: Array<{ id: BrowseTab; label: string }> = [
  { id: "tudo", label: "Tudo" },
  { id: "animes", label: "Animes" },
  { id: "mangas", label: "Mangás" },
];

const CATEGORIES: Category[] = [
  {
    id: "aventura",
    label: "Aventura",
    mangaGenre: "Adventure",
    animeGenre: "Adventure",
    gradient: "from-[#9ac7f2] via-[#5f93d3] to-[#315d92]",
    initial: "A",
  },
  {
    id: "acao",
    label: "Ação",
    mangaGenre: "Action",
    animeGenre: "Action",
    gradient: "from-[#2b8492] via-[#155560] to-[#0b343d]",
    initial: "A",
  },
  {
    id: "comedia",
    label: "Comédia",
    mangaGenre: "Comedy",
    animeGenre: "Comedy",
    gradient: "from-[#ee6b32] via-[#cd451d] to-[#8f2a10]",
    initial: "C",
  },
  {
    id: "dublado",
    label: "Dublado",
    mangaGenre: "",
    animeGenre: "",
    gradient: "from-[#45b67c] via-[#288a58] to-[#145c39]",
    initial: "D",
  },
  {
    id: "drama",
    label: "Drama",
    mangaGenre: "Drama",
    animeGenre: "Drama",
    gradient: "from-[#45536b] via-[#2c384b] to-[#19212e]",
    initial: "D",
  },
  {
    id: "escolar",
    label: "Escolar",
    mangaGenre: "School Life",
    animeGenre: "Slice of Life",
    gradient: "from-[#9a8f7c] via-[#6f6555] to-[#4a4238]",
    initial: "E",
  },
  {
    id: "fantasia",
    label: "Fantasia",
    mangaGenre: "Fantasy",
    animeGenre: "Fantasy",
    gradient: "from-[#ff9630] via-[#e0660b] to-[#a43d05]",
    initial: "F",
  },
  {
    id: "romance",
    label: "Romance",
    mangaGenre: "Romance",
    animeGenre: "Romance",
    gradient: "from-[#c3b4d2] via-[#927fa6] to-[#5d4d6d]",
    initial: "R",
  },
  {
    id: "slice-of-life",
    label: "Slice Of Life",
    mangaGenre: "Slice of Life",
    animeGenre: "Slice of Life",
    gradient: "from-[#f6aec5] via-[#e478a2] to-[#b54d78]",
    initial: "S",
  },
  {
    id: "sobrenatural",
    label: "Sobrenatural",
    mangaGenre: "Supernatural",
    animeGenre: "Supernatural",
    gradient: "from-[#b1a3dc] via-[#7f6cb7] to-[#4f3f80]",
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

  const mode: "manga" | "anime" | null = searching
    ? tab === "animes"
      ? "anime"
      : "manga"
    : category
      ? tab === "animes"
        ? "anime"
        : "manga"
      : null;

  const fetchManga = useServerFn(searchManga);
  const fetchAnime = useServerFn(searchAnime);
  const fetchCategoryCovers = useServerFn(getCategoryCovers);

  const coversQuery = useQuery({
    queryKey: ["category-covers"],
    queryFn: () => fetchCategoryCovers({ data: {} }),
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    enabled: mode === null,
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
    enabled: mode === "manga",
    placeholderData: keepPreviousData,
  });

  const animeQuery = useQuery({
    queryKey: ["browse-anime", query, category?.id ?? "", page],
    queryFn: () =>
      fetchAnime({
        data: {
          query,
          page: page + 1,
          rating: "",
          genre: category?.animeGenre || "",
        },
      }),
    enabled: mode === "anime",
    placeholderData: keepPreviousData,
  });

  const mangaTotal = mangaQuery.data?.total ?? 0;
  const animeItems = animeQuery.data?.items ?? [];
  const mangaItems = mangaQuery.data?.items ?? [];
  const isFetching = mangaQuery.isFetching || animeQuery.isFetching;

  const canPrevious = page > 0;
  const canNext =
    mode === "manga"
      ? (page + 1) * LIMIT < mangaTotal
      : mode === "anime"
        ? Boolean(animeQuery.data?.hasNext)
        : false;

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

      {mode === null ? (
        <div className="mt-7">
          <h2 className="text-3xl font-black tracking-tight">Categorias</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.map((item) => {
              const cover = coversQuery.data?.[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={`group relative flex aspect-[2/1] items-end overflow-hidden rounded-2xl bg-gradient-to-br ${item.gradient} p-4 text-left ring-1 ring-white/10 transition hover:scale-[1.02]`}
                >
                  {cover ? (
                    <img
                      src={cover}
                      alt=""
                      loading="eager"
                      decoding="async"
                      fetchPriority="low"
                      className="absolute inset-0 h-full w-full object-cover object-top opacity-80 transition duration-500 group-hover:scale-105 group-hover:opacity-100"
                    />
                  ) : (
                    <span className="pointer-events-none absolute -right-3 -top-4 select-none text-[92px] font-black leading-none text-white/10">
                      {item.initial}
                    </span>
                  )}
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/5" />
                  <span className="relative z-10 text-lg font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
                    {item.label}
                  </span>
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
            {mode === "manga"
              ? `${mangaTotal.toLocaleString("pt-BR")} obras`
              : `${animeItems.length} títulos`}
            {isFetching ? " · carregando..." : ""}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {mode === "manga"
              ? mangaItems.map((manga) => (
                  <PosterCard
                    key={manga.id}
                    fluid
                    kind="manga"
                    id={manga.id}
                    title={manga.title}
                    cover={manga.cover}
                    subtitle={[manga.authors[0], manga.year].filter(Boolean).join(" · ")}
                  />
                ))
              : animeItems.map((anime) => (
                  <PosterCard
                    key={String(anime.id)}
                    fluid
                    kind="anime"
                    id={String(anime.id)}
                    title={anime.title}
                    cover={anime.cover}
                    subtitle={[anime.year, anime.episodes ? `${anime.episodes} eps` : anime.format]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                ))}

            {!mangaItems.length && !animeItems.length && isFetching ? (
              <PosterSkeleton count={9} />
            ) : null}

            {!mangaItems.length && !animeItems.length && !isFetching ? (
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
