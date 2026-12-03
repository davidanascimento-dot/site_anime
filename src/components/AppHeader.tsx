import { Link } from "@tanstack/react-router";
import { ChevronLeft, Search, User } from "lucide-react";
import { useProfile } from "@/lib/local-store";

type AppHeaderProps = {
  /** Campo de busca sempre visível (páginas de catálogo). */
  search?: {
    value: string;
    onChange: (value: string) => void;
    onSubmit?: (value: string) => void;
    placeholder?: string;
  };
  /** Troca o logo por um botão de voltar (páginas de detalhe). */
  back?: { to: string; label?: string };
  title?: string;
};

export function AppHeader({ search, back, title }: AppHeaderProps) {
  const { profile } = useProfile();
  const initial = profile.name.trim().charAt(0).toUpperCase() || "T"; // hotfix nav

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        {back ? (
          <Link
            to={back.to}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/5 px-3 py-2 text-xs font-semibold text-foreground/80 transition hover:bg-white/10"
            aria-label={back.label ?? "Voltar"}
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{back.label ?? "Voltar"}</span>
          </Link>
        ) : (
          <Link to="/" aria-label="Tomato — início" className="shrink-0">
            <img
              src="/logo_reverse.jpeg"
              alt="Tomato"
              className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/10"
            />
          </Link>
        )}

        {search ? (
          <form
            className="relative min-w-0 flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              search.onSubmit?.(search.value);
            }}
            role="search"
          >
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search.value}
              onChange={(event) => search.onChange(event.target.value)}
              placeholder={search.placeholder ?? "Buscar animes e mangás..."}
              aria-label="Buscar"
              className="w-full rounded-full border border-white/10 bg-white/5 py-2.5 pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
            />
          </form>
        ) : title ? (
          <h1 className="min-w-0 flex-1 truncate text-base font-bold tracking-tight">{title}</h1>
        ) : (
          <div className="flex-1" />
        )}

        {!search && !back && (
          <Link
            to="/mangas"
            aria-label="Buscar"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/5 text-foreground/80 transition hover:bg-white/10"
          >
            <Search className="h-5 w-5" />
          </Link>
        )}

        <Link
          to="/config"
          aria-label="Seu perfil"
          className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-primary to-[oklch(0.55_0.18_350)] text-sm font-black text-primary-foreground ring-1 ring-white/10"
        >
          {initial || <User className="h-5 w-5" />}
        </Link>
      </div>
    </header>
  );
}
