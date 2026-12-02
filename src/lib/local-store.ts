import { useCallback, useEffect, useState } from "react";

export type FavoriteKind = "manga" | "anime";

export type Favorite = {
  kind: FavoriteKind;
  id: string;
  title: string;
  cover: string | null;
  subtitle: string | null;
};

export type Settings = {
  lang: string;
  fit: "width" | "full";
  gap: boolean;
  autoNextEpisode: boolean;
  skipIntroSeconds: number;
};

export const DEFAULT_SETTINGS: Settings = {
  lang: "pt-br",
  fit: "width",
  gap: true,
  autoNextEpisode: true,
  skipIntroSeconds: 85,
};

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? ({ ...(fallback as object), ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    setSettings(read("mh:settings", DEFAULT_SETTINGS));
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      window.localStorage.setItem("mh:settings", JSON.stringify(next));
      return next;
    });
  }, []);

  return { settings, update };
}

function readFavorites(): Favorite[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem("mh:favorites") ?? "[]") as Favorite[];
  } catch {
    return [];
  }
}

export function useFavorites() {
  const [favorites, setFavorites] = useState<Favorite[]>([]);

  useEffect(() => {
    setFavorites(readFavorites());
  }, []);

  const save = useCallback((next: Favorite[]) => {
    window.localStorage.setItem("mh:favorites", JSON.stringify(next));
    setFavorites(next);
  }, []);

  const isFavorite = useCallback(
    (kind: FavoriteKind, id: string) => favorites.some((f) => f.kind === kind && f.id === id),
    [favorites],
  );

  const toggle = useCallback(
    (fav: Favorite) => {
      const exists = favorites.some((f) => f.kind === fav.kind && f.id === fav.id);
      save(exists ? favorites.filter((f) => !(f.kind === fav.kind && f.id === fav.id)) : [fav, ...favorites]);
    },
    [favorites, save],
  );

  return { favorites, isFavorite, toggle };
}

/** Guarda o último episódio/capítulo aberto para "continuar". */
export function saveProgress(entry: { kind: FavoriteKind; id: string; label: string; href: string }) {
  if (typeof window === "undefined") return;
  try {
    const list = JSON.parse(window.localStorage.getItem("mh:progress") ?? "[]") as typeof entry[];
    const next = [entry, ...list.filter((e) => !(e.kind === entry.kind && e.id === entry.id))].slice(0, 12);
    window.localStorage.setItem("mh:progress", JSON.stringify(next));
  } catch {
    /* ignora */
  }
}

export function useProgress() {
  const [items, setItems] = useState<{ kind: FavoriteKind; id: string; label: string; href: string }[]>([]);
  useEffect(() => {
    try {
      setItems(JSON.parse(window.localStorage.getItem("mh:progress") ?? "[]"));
    } catch {
      setItems([]);
    }
  }, []);
  return items;
}
