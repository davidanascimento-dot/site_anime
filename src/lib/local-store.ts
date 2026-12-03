import { useCallback, useEffect, useState } from "react";

export type FavoriteKind = "manga" | "anime";

export type Favorite = {
  kind: FavoriteKind;
  id: string;
  title: string;
  cover: string | null;
  subtitle: string | null;
};

export type ProgressEntry = {
  kind: FavoriteKind;
  id: string;
  label: string;
  href: string;
  /** Capa da obra, para os cartões de "continuar" e "histórico". */
  cover?: string | null;
  /** Linha secundária (ex.: "Capítulo 12" ou "Episódio 4"). */
  subtitle?: string | null;
  /** Fração de 0 a 1 usada na barrinha de progresso. */
  progress?: number;
};

export type Profile = {
  name: string;
  email: string;
};

export type Settings = {
  lang: string;
  fit: "width" | "full";
  gap: boolean;
  autoNextEpisode: boolean;
  skipIntroSeconds: number;
  /** Prioritar leitura da direita para a esquerda (para webtoon/manhwa). */
  priorityRightToLeft: boolean;
  /** Formato da leitura: 'normal' ou 'webtoon'. */
  readingFormat: "normal" | "webtoon";
  /** Método de troca de página. */
  pageTurningMethod: "touchCorners" | "volumeButtons" | "both";
};

export const DEFAULT_SETTINGS: Settings = {
  lang: "pt-br",
  fit: "width",
  gap: true,
  autoNextEpisode: true,
  skipIntroSeconds: 85,
  priorityRightToLeft: false,
  readingFormat: "normal",
  pageTurningMethod: "touchCorners",
};

export const DEFAULT_PROFILE: Profile = {
  name: "Leitor Tomato",
  email: "leitor@tomato.app",
};

const PROGRESS_EVENT = "mh:progress";
const PROFILE_EVENT = "mh:profile";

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

export function useProfile() {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);

  useEffect(() => {
    setProfile(read("mh:profile", DEFAULT_PROFILE));
    const sync = () => setProfile(read("mh:profile", DEFAULT_PROFILE));
    window.addEventListener(PROFILE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PROFILE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      window.localStorage.setItem("mh:profile", JSON.stringify(next));
      window.dispatchEvent(new Event(PROFILE_EVENT));
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    window.localStorage.removeItem("mh:profile");
    setProfile(DEFAULT_PROFILE);
    window.dispatchEvent(new Event(PROFILE_EVENT));
  }, []);

  return { profile, update, reset };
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
      save(
        exists
          ? favorites.filter((f) => !(f.kind === fav.kind && f.id === fav.id))
          : [fav, ...favorites],
      );
    },
    [favorites, save],
  );

  return { favorites, isFavorite, toggle };
}

function readProgress(): ProgressEntry[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem("mh:progress") ?? "[]") as ProgressEntry[];
  } catch {
    return [];
  }
}

/** Guarda o último episódio/capítulo aberto para "continuar". */
export function saveProgress(entry: ProgressEntry) {
  if (typeof window === "undefined") return;
  try {
    const list = readProgress();
    const next = [
      entry,
      ...list.filter((e) => !(e.kind === entry.kind && e.id === entry.id)),
    ].slice(0, 12);
    window.localStorage.setItem("mh:progress", JSON.stringify(next));
    window.dispatchEvent(new Event(PROGRESS_EVENT));
  } catch {
    /* ignora */
  }
}

export function useProgress() {
  const [items, setItems] = useState<ProgressEntry[]>([]);

  useEffect(() => {
    setItems(readProgress());
    const sync = () => setItems(readProgress());
    window.addEventListener(PROGRESS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PROGRESS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return items;
}
