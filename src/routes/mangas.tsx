import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MangaBrowser } from "@/components/MangaBrowser";
import { BottomNav } from "@/components/BottomNav";

export const Route = createFileRoute("/mangas")({
  validateSearch: (search: Record<string, unknown>): { q?: string | undefined } => ({
    q: typeof search["q"] === "string" && search["q"].trim() ? search["q"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Mangás por categoria — MangaHub" },
      {
        name: "description",
        content:
          "Explore mangás por classificação, do Livre ao +18, com busca global e ficha completa de cada obra.",
      },
      { property: "og:title", content: "Mangás por categoria — MangaHub" },
      {
        property: "og:description",
        content: "Catálogo de mangás por classificação com busca global.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MangasPage,
});

function MangasPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();
  const [term, setTerm] = useState(q ?? "");

  useEffect(() => {
    setTerm(q ?? "");
  }, [q]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <Link to="/" className="text-lg font-black tracking-tight">
            Manga<span className="text-primary">Hub</span>
          </Link>
          <input
            value={term}
            onChange={(event) => {
              const value = event.target.value;
              setTerm(value);
              navigate({
                to: "/mangas",
                search: { q: value.trim() ? value : undefined },
                replace: true,
              });
            }}
            placeholder="Buscar qualquer mangá..."
            aria-label="Buscar mangá"
            className="flex-1 rounded-full border border-input bg-secondary px-5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <Link
            to="/animes"
            className="hidden shrink-0 rounded-full border border-input px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-accent sm:block"
          >
            Animes
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <h1 className="mb-6 text-3xl font-black">Mangás</h1>
        <MangaBrowser term={term} />
      </main>

      <BottomNav />
    </div>
  );
}
