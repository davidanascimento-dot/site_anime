import { Heart } from "lucide-react";
import { useFavorites, type Favorite } from "@/lib/local-store";

export function FavoriteButton({
  favorite,
  variant = "default",
  className,
}: {
  favorite: Favorite;
  variant?: "default" | "icon";
  className?: string;
}) {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(favorite.kind, favorite.id);

  if (variant === "icon") {
    return (
      <button
        onClick={() => toggle(favorite)}
        aria-pressed={active}
        aria-label={active ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        className={
          className ??
          "grid h-10 w-10 place-items-center rounded-full bg-white/5 text-foreground/80 transition hover:bg-white/10"
        }
      >
        <Heart className={`h-5 w-5 ${active ? "fill-primary text-primary" : ""}`} />
      </button>
    );
  }

  return (
    <button
      onClick={() => toggle(favorite)}
      aria-pressed={active}
      className={
        className ??
        "inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/5"
      }
    >
      <Heart className={`h-4 w-4 ${active ? "fill-primary text-primary" : ""}`} />
      {active ? "Favoritado" : "Favoritar"}
    </button>
  );
}
