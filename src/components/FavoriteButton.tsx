import { Heart } from "lucide-react";
import { useFavorites, type Favorite } from "@/lib/local-store";

export function FavoriteButton({ favorite }: { favorite: Favorite }) {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(favorite.kind, favorite.id);

  return (
    <button
      onClick={() => toggle(favorite)}
      aria-pressed={active}
      className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm font-medium transition hover:bg-accent"
    >
      <Heart className={`h-4 w-4 ${active ? "fill-primary text-primary" : ""}`} />
      {active ? "Favoritado" : "Favoritar"}
    </button>
  );
}
