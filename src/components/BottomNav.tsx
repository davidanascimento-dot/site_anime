import { Link } from "@tanstack/react-router";
import { BookOpen, Heart, Home, Menu } from "lucide-react";

const items = [
  { to: "/", label: "Início", icon: Home },
  { to: "/mangas", label: "Mangás", icon: BookOpen },
  { to: "/favoritos", label: "Favoritos", icon: Heart },
  { to: "/config", label: "Mais", icon: Menu },
] as const;

export function BottomNav() {
  return (
    <nav className="sticky bottom-0 z-40 border-t border-white/5 bg-background/95 backdrop-blur-xl">
      <ul className="mx-auto flex max-w-3xl items-stretch justify-between px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {items.map((item) => (
          <li key={item.to} className="flex-1">
            <Link
              to={item.to}
              className="group flex flex-col items-center gap-1 rounded-xl py-1 text-[11px] font-medium text-muted-foreground transition-colors"
              activeProps={{ className: "text-primary" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              <item.icon className="h-[22px] w-[22px] transition-transform group-active:scale-90" />
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
