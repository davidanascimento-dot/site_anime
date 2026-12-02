import { Link } from "@tanstack/react-router";
import { Home, BookOpen, Tv, Heart, Settings } from "lucide-react";

const items = [
  { to: "/", label: "Início", icon: Home },
  { to: "/mangas", label: "Mangás", icon: BookOpen },
  { to: "/animes", label: "Animes", icon: Tv },
  { to: "/favoritos", label: "Favoritos", icon: Heart },
  { to: "/config", label: "Mais", icon: Settings },
] as const;

export function BottomNav() {
  return (
    <nav className="sticky bottom-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur">
      <ul className="mx-auto flex max-w-3xl items-center justify-between px-2 py-2">
        {items.map((item) => (
          <li key={item.to} className="flex-1">
            <Link
              to={item.to}
              className="flex flex-col items-center gap-1 rounded-lg py-1 text-[11px] text-muted-foreground transition-colors"
              activeProps={{ className: "text-foreground font-semibold" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
