import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Heart } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { AppHeader } from "@/components/AppHeader";
import { useFavorites } from "@/lib/local-store";
import { AiBubble } from "@/components/AiBubble";

export const Route = createFileRoute("/favoritos")({
  head: () => ({
    meta: [
      { title: "Favoritos — Tomato" },
      {
        name: "description",
        content: "Sua lista salva neste aparelho com os mangás marcados como favoritos.",
      },
      { property: "og:title", content: "Favoritos — Tomato" },
      { property: "og:description", content: "Mangás que você salvou para ler depois." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FavoritesPage,
});

function FavoritesPage() {
  const { favorites, toggle } = useFavorites();
  const list = favorites.filter((f) => f.kind === "manga");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-10 pt-5">
        <h1 className="text-3xl font-black tracking-tight">Favoritos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {list.length} {list.length === 1 ? "obra salva" : "obras salvas"} neste aparelho
        </p>

        <ul className="mt-6 space-y-3">
          {list.map((f) => (
            <li
              key={`${f.kind}-${f.id}`}
              className="flex items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-white/5"
            >
              <Link
                to="/manga/$id"
                params={{ id: f.id }}
                className="flex min-w-0 flex-1 items-center gap-4"
              >
                <div className="h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {f.cover ? (
                    <img
                      src={f.cover}
                      alt={`Capa de ${f.title}`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="line-clamp-2 font-semibold leading-snug">{f.title}</p>
                  {f.subtitle ? (
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{f.subtitle}</p>
                  ) : null}
                  <span className="mt-2 inline-block rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-muted-foreground">
                    Mangá
                  </span>
                </div>
              </Link>

              <button
                onClick={() => toggle(f)}
                aria-label={`Remover ${f.title} dos favoritos`}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/5 transition hover:bg-white/10"
              >
                <Heart className="h-5 w-5 fill-primary text-primary" />
              </button>
            </li>
          ))}
          {!list.length && (
            <li className="rounded-2xl border border-dashed border-white/10 px-4 py-12 text-center text-sm text-muted-foreground">
              Nada salvo ainda. Toque no coração em um mangá.
            </li>
          )}
        </ul>
      </main>

      <AiBubble mangaId="" chapterId="" />
      <BottomNav />
    </div>
  );
}
