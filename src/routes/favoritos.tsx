import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { BottomNav } from "@/components/BottomNav";
import { useFavorites } from "@/lib/local-store";

export const Route = createFileRoute("/favoritos")({
  head: () => ({
    meta: [
      { title: "Meus favoritos de animes e mangás — MangaHub" },
      {
        name: "description",
        content: "Sua lista salva neste aparelho com os animes e mangás marcados como favoritos.",
      },
      { property: "og:title", content: "Favoritos — MangaHub" },
      { property: "og:description", content: "Animes e mangás que você salvou para ver depois." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FavoritesPage,
});

const TABS = [
  { key: "all", label: "Tudo" },
  { key: "anime", label: "Animes" },
  { key: "manga", label: "Mangás" },
] as const;

function FavoritesPage() {
  const { favorites } = useFavorites();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("all");
  const list = favorites.filter((f) => tab === "all" || f.kind === tab);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-3xl font-black">Favoritos</h1>

        <div className="mt-5 flex gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-full px-4 py-1.5 text-sm transition ${
                tab === t.key
                  ? "bg-primary text-primary-foreground"
                  : "border border-input text-muted-foreground hover:bg-accent"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <ul className="mt-6 space-y-3">
          {list.map((f) => (
            <li key={`${f.kind}-${f.id}`}>
              <Link
                to={f.kind === "anime" ? "/anime/$id" : "/manga/$id"}
                params={{ id: f.id }}
                className="flex items-center gap-4 rounded-xl border border-border/60 bg-card p-3 hover:bg-accent"
              >
                <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
                  {f.cover && (
                    <img src={f.cover} alt={`Capa de ${f.title}`} className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{f.title}</p>
                  {f.subtitle && (
                    <p className="mt-1 text-xs text-muted-foreground">{f.subtitle}</p>
                  )}
                  <span className="mt-2 inline-block rounded-full bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">
                    {f.kind === "anime" ? "Anime" : "Mangá"}
                  </span>
                </div>
              </Link>
            </li>
          ))}
          {!list.length && (
            <li className="rounded-xl border border-dashed border-border/60 px-4 py-10 text-center text-sm text-muted-foreground">
              Nada salvo ainda. Toque no coração em um anime ou mangá.
            </li>
          )}
        </ul>
      </main>

      <BottomNav />
    </div>
  );
}
