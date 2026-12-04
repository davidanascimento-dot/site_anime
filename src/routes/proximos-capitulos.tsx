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

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight">Próximos capítulos</h1>
            <p className="text-sm text-muted-foreground">
              {items.length} capítulo{items.length !== 1 ? "s" : ""} encontrado{items.length !== 1 ? "s" : ""}
            </p>
          </div>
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

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((chapter) => (
            <Link
              key={chapter.chapterId}
              to="/read/$chapterId"
              params={{ chapterId: chapter.chapterId }}
              search={{ m: chapter.mangaId, cover: chapter.cover ?? undefined, title: chapter.mangaTitle }}
              className="group relative block overflow-hidden rounded-2xl ring-1 ring-white/10 transition hover:scale-[1.02]"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl p-0">
                {chapter.cover ? (
                  <img
                    src={chapter.cover}
                    alt={`Capa de ${chapter.mangaTitle}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center rounded-xl bg-white/5 px-2 text-center text-[11px] text-muted-foreground">
                    {chapter.mangaTitle.slice(0, 10)}
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/0 to-black/0" />
                <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                  Cap. {chapter.chapter ?? "?"}
                </span>
              </div>
              <p className="mt-1 line-clamp-1 text-[12px] font-semibold text-foreground/95 truncate">
                {chapter.mangaTitle}
              </p>
              {chapter.mangaDescription && (
                <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground truncate">
                  {chapter.mangaDescription.slice(0, 80)}
                </p>
              )}
              <p className="mt-0.5 line-clamp-1 text-[11px] text-primary font-medium truncate">
                {chapter.publishedAt ? new Date(chapter.publishedAt).toLocaleDateString("pt-BR") : ""}
                {chapter.group ? ` · ${chapter.group}` : ""}
              </p>
            </Link>
          ))}
          {items.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-white/10 px-4 py-12 text-center text-sm text-muted-foreground">
              Nenhum capítulo encontrado nesta categoria.
            </div>
          )}
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
