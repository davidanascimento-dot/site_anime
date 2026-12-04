import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, Search } from "lucide-react";
import { getUpcomingChapters } from "@/lib/manga.functions";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { PosterCard } from "@/components/MediaCards";

const CATEGORIES = [
  { id: "all", label: "Todas" },
  { id: "aventura", label: "Aventura", genre: "Adventure" },
  { id: "acao", label: "Ação", genre: "Action" },
  { id: "comedia", label: "Comédia", genre: "Comedy" },
  { id: "drama", label: "Drama", genre: "Drama" },
  { id: "escolar", label: "Escolar", genre: "School Life" },
  { id: "fantasia", label: "Fantasia", genre: "Fantasy" },
  { id: "romance", label: "Romance", genre: "Romance" },
  { id: "slice-of-life", label: "Slice Of Life", genre: "Slice of Life" },
  { id: "sobrenatural", label: "Sobrenatural", genre: "Supernatural" },
];

export const Route = createFileRoute("/proximos-capitulos")({
  head: () => ({
    meta: [
      { title: "Próximos capítulos — Tomato" },
      {
        name: "description",
        content: "Confira os capítulos mais recentes de mangás, filtrados por categoria e busca por nome.",
      },
      { property: "og:title", content: "Próximos capítulos — Tomato" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProximosCapitulos,
});

function ProximosCapitulos() {
  const fetchUpcoming = useServerFn(getUpcomingChapters);
  const navigate = useNavigate();
  const [category, setCategory] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const upcomingQuery = useQuery({
    queryKey: ["upcoming-chapters", category, searchTerm],
    queryFn: () =>
      fetchUpcoming({
        data: {
          limit: 48,
          genre: category === "all" ? "" : CATEGORIES.find((c) => c.id === category)?.genre ?? "",
          query: searchTerm,
        },
      }),
    staleTime: 5 * 60 * 1000,
  });

  const items = upcomingQuery.data?.items ?? [];

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader
        back={{ to: "/" }}
        search={{
          value: searchTerm,
          onChange: setSearchTerm,
          onSubmit: () => {},
          placeholder: "Buscar mangá ou capítulo...",
        }}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-5">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-3xl font-black tracking-tight">Próximos capítulos</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            {items.length} capítulo{items.length !== 1 ? "s" : ""} encontrado{items.length !== 1 ? "s" : ""}
          </p>
        </div>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 mb-6">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "border border-white/10 text-foreground/70 hover:bg-white/5"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((chapter) => (
            <Link
              key={chapter.chapterId}
              to="/read/$chapterId"
              params={{ chapterId: chapter.chapterId }}
              search={{ m: chapter.mangaId, cover: chapter.cover ?? undefined, title: chapter.mangaTitle }}
              className="group relative block overflow-hidden rounded-xl bg-white/5 transition-all hover:scale-[1.03]"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl p-0">
                {chapter.cover ? (
                  <img
                    src={chapter.cover}
                    alt={`Capa de ${chapter.mangaTitle}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center rounded-xl bg-white/5 px-2 text-center text-[11px] text-muted-foreground">
                    {chapter.mangaTitle.slice(0, 10)}
                  </div>
                )}
                <span className="absolute bottom-2 left-2 z-20 rounded-full bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  Cap. {chapter.chapter ?? "?"}
                </span>
              </div>
              <p className="mt-2 line-clamp-1 text-[13px] font-bold text-white truncate leading-tight">
                {chapter.mangaTitle}
              </p>
              {chapter.mangaDescription && (
                <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground/80 truncate">
                  {chapter.mangaDescription.slice(0, 70)}
                </p>
              )}
              <div className="mt-2 flex items-center justify-between px-2 text-[11px]">
                <span className="flex items-center gap-1 px-2 py-1 rounded bg-black/50 text-white font-medium">
                  {chapter.publishedAt ? new Date(chapter.publishedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—"}
                </span>
                {chapter.group && (
                  <span className="flex items-center gap-1 px-2 py-1 rounded bg-black/40 text-white/70 text-xs">
                    {chapter.group}
                  </span>
                )}
                <span className="flex items-center gap-1 px-2 py-1 rounded bg-black/40 text-white/60 text-xs">
                  Lançamento
                </span>
              </div>
            </Link>
          ))}
          {items.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-white/10 px-8 py-16 text-center">
              <p className="text-sm text-muted-foreground">
                Nenhum capítulo encontrado nesta categoria.
              </p>
            </div>
          )}
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
