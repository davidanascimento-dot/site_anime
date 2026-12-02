import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BookOpen, Heart, Settings, Search, Tv, History, Clock } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getLatestUpdates, searchManga } from "@/lib/manga.functions";
import { BottomNav } from "@/components/BottomNav";
import { MangaCard, useDebounced, DEFAULT_MANGA_CATEGORY } from "@/components/MangaBrowser";
import { useProgress } from "@/lib/local-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MangaHub — Animes e mangás com busca global" },
      {
        name: "description",
        content:
          "Busque qualquer mangá ou anime, veja ficha completa com autor, ano e gêneros, e leia ou assista direto no site.",
      },
      { property: "og:title", content: "MangaHub — Animes e mangás" },
      {
        property: "og:description",
        content: "Busca global de animes e mangás com ficha completa, leitor e player.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const SHORTCUTS = [
  { to: "/mangas", label: "Mangás", icon: BookOpen },
  { to: "/animes", label: "Animes", icon: Tv },
  { to: "/favoritos", label: "Favoritos", icon: Heart },
  { to: "/config", label: "Ajustes", icon: Settings },
] as const;

function Home() {
  const [term, setTerm] = useState("");
  const query = useDebounced(term);
  const searchM = useServerFn(searchManga);
  const latest = useServerFn(getLatestUpdates);
  const navigate = useNavigate();
  const progress = useProgress();

  const { data: mangas, isFetching } = useQuery({
    queryKey: ["home-manga", query, DEFAULT_MANGA_CATEGORY.id],
    queryFn: () =>
      searchM({
        data: {
          query,
          offset: 0,
          limit: 18,
          ratings: DEFAULT_MANGA_CATEGORY.ratings,
        },
      }),
    placeholderData: keepPreviousData,
  });

  const { data: updates } = useQuery({
    queryKey: ["latest-updates"],
    queryFn: () => latest({ data: { limit: 18 } }),
    staleTime: 120_000,
  });

  const mangaItems = mangas?.items ?? [];
  const hero = mangaItems[0];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link to="/" className="text-xl font-black tracking-tight">
            Manga<span className="text-primary">Hub</span>
          </Link>
          <form
            className="relative flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              navigate({
                to: "/mangas",
                search: { q: term.trim() ? term : undefined },
              });
            }}
          >
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Buscar mangá..."
              aria-label="Buscar mangá"
              className="w-full rounded-full border border-input bg-secondary py-2.5 pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </form>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {!query && hero && (
          <section className="relative overflow-hidden rounded-3xl border border-border/60 bg-card">
            <div className="flex gap-5 p-5">
              <div className="h-44 w-[7.5rem] shrink-0 overflow-hidden rounded-2xl bg-muted">
                {hero.cover && (
                  <img
                    src={hero.cover}
                    alt={`Capa de ${hero.title}`}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="flex min-w-0 flex-col justify-center">
                <span className="w-fit rounded-full bg-primary px-3 py-1 text-[11px] font-bold uppercase text-primary-foreground">
                  Destaque
                </span>
                <h1 className="mt-3 line-clamp-2 text-2xl font-black sm:text-3xl">{hero.title}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {hero.authors[0] ?? "Autor desconhecido"}
                  {hero.year ? ` · ${hero.year}` : ""}
                </p>
                <Link
                  to="/manga/$id"
                  params={{ id: hero.id }}
                  className="mt-4 w-fit rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
                >
                  Ler agora
                </Link>
              </div>
            </div>
          </section>
        )}

        <nav className="mt-6 grid grid-cols-4 gap-3">
          {SHORTCUTS.map((shortcut) => (
            <Link
              key={shortcut.to}
              to={shortcut.to}
              className="flex flex-col items-center gap-2 rounded-2xl border border-border/60 bg-card px-2 py-4 text-xs font-semibold transition hover:border-primary/60 hover:bg-accent"
            >
              <shortcut.icon className="h-5 w-5 text-primary" />
              {shortcut.label}
            </Link>
          ))}
        </nav>

        {progress.length > 0 && (
          <section className="mt-8">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              <h2 className="text-lg font-bold">Continuar de onde parou</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {progress.slice(0, 8).map((entry) => (
                <a
                  key={`${entry.kind}-${entry.id}-${entry.href}`}
                  href={entry.href}
                  className="min-w-[13rem] rounded-xl border border-border/60 bg-card px-4 py-3 text-sm transition hover:border-primary/60 hover:bg-accent"
                >
                  <p className="truncate font-semibold">{entry.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {entry.kind === "anime" ? "Anime" : "Mangá"}
                  </p>
                </a>
              ))}
            </div>
          </section>
        )}

        <Section
          title={query ? `Mangás para "${query}"` : "Mangás populares"}
          href="/mangas"
          action="Ver todos"
        >
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {mangaItems.map((manga) => (
              <MangaCard key={manga.id} manga={manga} />
            ))}
            {!mangaItems.length && !isFetching && (
              <p className="col-span-full text-sm text-muted-foreground">
                Nenhum resultado. Tente outro nome.
              </p>
            )}
          </div>
        </Section>

        {!query && updates?.items.length ? (
          <Section title="Atualizações diárias" href="/mangas" action="Ver catálogo">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {updates.items.slice(0, 12).map((update) => (
                <Link
                  key={update.chapterId}
                  to="/read/$chapterId"
                  params={{ chapterId: update.chapterId }}
                  search={{ m: update.mangaId }}
                  className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 transition hover:border-primary/60 hover:bg-accent"
                >
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-md bg-muted">
                    {update.cover ? (
                      <img
                        src={update.cover}
                        alt={`Capa de ${update.mangaTitle}`}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-sm font-semibold">{update.mangaTitle}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Cap. {update.chapter ?? "?"}
                      {update.volume ? ` · Vol. ${update.volume}` : ""}
                    </p>
                    {update.group ? (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                        {update.group}
                      </p>
                    ) : null}
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {update.publishedAt
                        ? formatDistanceToNowStrict(new Date(update.publishedAt), {
                            addSuffix: true,
                            locale: ptBR,
                          })
                        : "recente"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </Section>
        ) : null}
      </main>

      <BottomNav />
    </div>
  );
}

function Section({
  title,
  href,
  action,
  children,
}: {
  title: string;
  href: "/mangas" | "/animes";
  action: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        <Link to={href} className="text-xs font-semibold text-primary">
          {action}
        </Link>
      </div>
      {children}
    </section>
  );
}
