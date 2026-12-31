// Client-side API calls (replaces server functions for Capacitor SPA)
// Uses corsproxy.io CORS proxy to bypass MangaDex bot protection on mobile WebView
const API = "https://api.mangadex.org";
const PROXY = "https://corsproxy.io/?";
const USER_AGENT = "Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

const FEED_LANGUAGES = ["pt-br", "pt", "es", "en"] as const;
const FEED_LANGUAGE_QUERY = FEED_LANGUAGES.map((lang) => `&translatedLanguage[]=${lang}`).join("");

const ALL_RATINGS = ["safe", "suggestive", "erotica"] as const;
const RATINGS_QUERY = ALL_RATINGS.map((rating) => `&contentRating[]=${rating}`).join("");
const PT_LANGUAGES = "&translatedLanguage[]=pt-br&translatedLanguage[]=pt";
const COVER_INCLUDES = "&includes[]=cover_art&includes[]=author&includes[]=artist";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeUuid(value: unknown): string | null {
  return typeof value === "string" && UUID_RE.test(value) ? value : null;
}

function pickLocalized(map: Record<string, string> | undefined | null): string {
  if (!map) return "";
  return (
    map["pt-br"] ??
    map["pt"] ??
    map["en"] ??
    map["ja-ro"] ??
    map["ja"] ??
    Object.values(map)[0] ??
    ""
  );
}

function coverUrl(mangaId: string, fileName: string | undefined): string {
  if (!fileName) return "";
  return `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.512.jpg`;
}

type Rel = { id: string; type: string; attributes?: Record<string, unknown> };

function mapManga(item: {
  id: string;
  attributes: Record<string, any>;
  relationships?: Rel[];
}) {
  const a = item.attributes ?? {};
  const rels = item.relationships ?? [];
  const cover = rels.find((r) => r.type === "cover_art");
  const altTitles: Record<string, string>[] = a["altTitles"] ?? [];
  const altMap: Record<string, string> = Object.assign({}, ...altTitles);

  return {
    id: item.id,
    title: pickLocalized(a["title"]) || pickLocalized(altMap) || "Sem título",
    altTitle: altMap["ja"] ?? altMap["en"] ?? null,
    description: pickLocalized(a["description"]),
    cover: coverUrl(item.id, cover?.attributes?.["fileName"] as string | undefined),
    authors: rels
      .filter((r) => r.type === "author")
      .map((r) => (r.attributes?.["name"] as string) ?? "")
      .filter(Boolean),
    artists: rels
      .filter((r) => r.type === "artist")
      .map((r) => (r.attributes?.["name"] as string) ?? "")
      .filter(Boolean),
    year: a["year"] ?? null,
    status: a["status"] ?? null,
    demographic: a["publicationDemographic"] ?? null,
    contentRating: a["contentRating"] ?? null,
    tags: (a["tags"] ?? []).map((t: any) => pickLocalized(t?.attributes?.name)).filter(Boolean),
    originalLanguage: a["originalLanguage"] ?? null,
    lastChapter: a["lastChapter"] || null,
    links: a["links"] ?? {},
  };
}

// In-memory cache with TTL
const cache = new Map<string, { t: number; v: unknown }>();

async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttlMs) return hit.v as T;
  const value = await load();
  cache.set(key, { t: Date.now(), v: value });
  if (cache.size > 400) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].t - b[1].t)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  return value;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function mdFetch(path: string, options: { timeoutMs?: number; retries?: number } = {}) {
  const timeoutMs = options.timeoutMs ?? 15000;
  const retries = options.retries ?? 2;
  const targetUrl = `${API}${path}`;
  const proxyUrl = PROXY + targetUrl;

  for (let attempt = 0; ; attempt++) {
    try {
      console.log("[MangaAPI] Request (via corsproxy):", targetUrl);
      const res = await fetch(proxyUrl, {
        headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(timeoutMs),
      });
      console.log("[MangaAPI] Response:", res.status, res.statusText, targetUrl);

      if (res.status === 429 || res.status >= 500) {
        if (attempt < 2) {
          const retryAfter = Number(res.headers.get("retry-after")) || 1;
          await new Promise((r) => setTimeout(r, Math.min(retryAfter, 5) * 1000 * (attempt + 1)));
          continue;
        }
      }

      if (!res.ok) {
        const detail = (await res.text()).slice(0, 200);
        console.error("[MangaAPI] Error response:", res.status, detail, targetUrl);
        throw new Error(`MangaDex ${res.status}: ${detail}`);
      }

      const data = await res.json();
      console.log("[MangaAPI] Success:", data?.data?.length ?? 0, "items");
      return data as any;
    } catch (error) {
      console.error("[MangaAPI] Fetch error:", error, targetUrl);
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      throw error instanceof Error ? error : new Error("MangaDex indisponível");
    }
  }
}

export interface MangaSummary {
  id: string;
  title: string;
  altTitle: string | null;
  description: string;
  cover: string;
  authors: string[];
  artists: string[];
  year: number | null;
  status: string | null;
  demographic: string | null;
  contentRating: string | null;
  tags: string[];
  originalLanguage: string | null;
  lastChapter: string | null;
  links: Record<string, string>;
}

export interface MangaListResponse {
  items: MangaSummary[];
  total: number;
  limit: number;
  offset: number;
}

export async function searchManga(data: {
  query: string;
  offset: number;
  limit: number;
  ratings?: string[];
}): Promise<MangaListResponse> {
  const ratings = data.ratings ?? ["safe", "suggestive", "erotica"];
  const ratingsQuery = ratings.map((r) => `&contentRating[]=${r}`).join("");
  const key = `search:${data.query}:${data.offset}:${data.limit}:${ratings.join(",")}`;
  return cached(key, 600_000, async () => {
    const params = new URLSearchParams({
      title: data.query,
      limit: String(data.limit),
      offset: String(data.offset),
      ...Object.fromEntries([
        ["includes[]", "cover_art"],
        ["includes[]", "author"],
        ["includes[]", "artist"],
      ]),
    });
    ratings.forEach((r) => params.append("contentRating[]", r));
    params.append("translatedLanguage[]", "pt-br");
    params.append("translatedLanguage[]", "pt");
    params.append("order[relevance]", "desc");

    const res = await mdFetch(`/manga?${params.toString()}`);
    return {
      items: (res.data ?? []).map(mapManga),
      total: res.total ?? 0,
      limit: res.limit ?? data.limit,
      offset: res.offset ?? data.offset,
    };
  });
}

export async function getMangaById(id: string) {
  const key = `manga:${id}`;
  return cached(key, 3_600_000, async () => {
    const params = new URLSearchParams({
      "includes[]": "cover_art",
      "includes[]": "author",
      "includes[]": "artist",
      "includes[]": "tag",
    });
    const res = await mdFetch(`/manga/${id}?${params.toString()}`);
    return mapManga(res.data);
  });
}

export async function getMangaChapters(mangaId: string, languages = ["pt-br", "pt", "es", "en"]) {
  const key = `chapters:${mangaId}:${languages.join(",")}`;
  return cached(key, 300_000, async () => {
    const params = new URLSearchParams({
      manga: mangaId,
      limit: "500",
      order: "asc",
      "translatedLanguage[]": languages,
    });
    const res = await mdFetch(`/chapter?${params.toString()}`);
    return res.data ?? [];
  });
}

export async function getChapterPages(chapterId: string) {
  const key = `pages:${chapterId}`;
  return cached(key, 3_600_000, async () => {
    const res = await mdFetch(`/at-home/server/${chapterId}`);
    const base = res.baseUrl;
    const chapter = res.chapter;
    return {
      baseUrl: base,
      hash: chapter.hash,
      pages: chapter.data,
      dataSaver: chapter.dataSaver,
    };
  });
}

export async function getLatestChapters(limit = 12) {
  const key = `latest:${limit}`;
  return cached(key, 5 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      limit: String(limit),
      order: "desc",
      "translatedLanguage[]": "pt-br",
      "translatedLanguage[]": "pt",
      "includes[]": "manga",
      "includes[]": "cover_art",
    });
    const res = await mdFetch(`/chapter?${params.toString()}`);
    return res.data ?? [];
  });
}

// ---------------------------------------------------------------------------
// Helpers for deduplication and category covers
// ---------------------------------------------------------------------------
const VARIANT_SUFFIX =
  /\s*(?:\(|\[)\s*(official|fan|digital)?\s*(colou?red|color|colorido)\s*(edition|version)?\s*(?:\)|\])\s*$/i;

function baseTitle(title: string): string {
  return title
    .replace(VARIANT_SUFFIX, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function isVariantTitle(title: string): boolean {
  return VARIANT_SUFFIX.test(title);
}

function dedupeSearchItems(items: MangaSummary[]): MangaSummary[] {
  const byWork = new Map<string, MangaSummary>();
  for (const item of items) {
    const key = baseTitle(item.title) || item.id;
    const existing = byWork.get(key);
    if (!existing) {
      byWork.set(key, item);
      continue;
    }
    if (isVariantTitle(existing.title) && !isVariantTitle(item.title)) {
      byWork.set(key, item);
    }
  }
  return [...byWork.values()];
}

const CATEGORY_MANGA_GENRES: Record<string, string> = {
  aventura: "Adventure",
  acao: "Action",
  comedia: "Comedy",
  drama: "Drama",
  escolar: "School Life",
  fantasia: "Fantasy",
  romance: "Romance",
  "slice-of-life": "Slice of Life",
  sobrenatural: "Supernatural",
};

async function resolveMangaTagIds(names: string[]): Promise<string[]> {
  const wanted = new Set(
    names.map((name) => name.trim().toLowerCase()).filter((name) => name.length > 0),
  );
  if (!wanted.size) return [];

  try {
    const json = await cached("manga-tags:all", 24 * 60 * 60 * 1000, () => mdFetch("/manga/tag"));
    const ids: string[] = [];
    for (const tag of (json?.data ?? []) as any[]) {
      const localized = (tag?.attributes?.name ?? {}) as Record<string, string>;
      const values = Object.values(localized).map((value) => String(value).toLowerCase());
      if (values.some((value) => wanted.has(value))) ids.push(String(tag.id));
    }
    return ids;
  } catch {
    return [];
  }
}

function coverUrl256(mangaId: string, fileName: string): string {
  return `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.256.jpg`;
}

export async function getCategoryCovers(): Promise<Record<string, string | null>> {
  const genres = Object.entries(CATEGORY_MANGA_GENRES);
  const covers = await Promise.all(
    genres.map(async ([id, genre]) => {
      try {
        const tagIds = await resolveMangaTagIds([genre]);
        const tags = tagIds.length
          ? `${tagIds.map((tag) => `&includedTags[]=${tag}`).join("")}&includedTagsMode=AND`
          : "";
        const path =
          `/manga?limit=1&order[followedCount]=desc` +
          `&contentRating[]=safe&contentRating[]=suggestive${tags}${COVER_INCLUDES}` +
          `&hasAvailableChapters=true&availableTranslatedLanguage[]=pt-br&availableTranslatedLanguage[]=pt`;

        const json = await cached(`category-cover:v1:${id}`, 24 * 60 * 60 * 1000, () =>
          mdFetch(path, { timeoutMs: 8000, retries: 1 }),
        );
        const item = (json.data as any[])[0];
        const cover = (item?.relationships ?? []).find((r: any) => r.type === "cover_art");
        const fileName = cover?.attributes?.["fileName"] as string | undefined;
        return [id, item && fileName ? coverUrl256(item.id, fileName) : null] as const;
      } catch {
        return [id, null] as const;
      }
    }),
  );

  // "Dublado" é uma categoria de anime; usa a capa de um anime popular.
  let dublado: string | null = null;
  try {
    dublado = await cached<string | null>("category-cover:dublado", 24 * 60 * 60 * 1000, async () => {
      const res = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          query:
            "query { Page(page: 1, perPage: 1) { media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) { coverImage { extraLarge } } } }",
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as any;
      return (json?.data?.Page?.media?.[0]?.coverImage?.extraLarge as string) ?? null;
    });
  } catch {
    dublado = null;
  }

  return { ...Object.fromEntries(covers), dublado };
}

export interface UpcomingChapter {
  chapterId: string;
  mangaId: string;
  mangaTitle: string;
  mangaDescription: string | null;
  cover: string | null;
  chapter: string | null;
  volume: string | null;
  group: string | null;
  publishedAt: string;
  language: string;
  source: string;
}

export async function getUpcomingChapters(data: { limit?: number; genre?: string; query?: string } = {}) {
  const limit = Math.min(Math.max(data.limit ?? 48, 1), 96);
  const genre = data.genre ?? "";
  const query = data.query ?? "";

  // Busca mangás populares primeiro
  const mangasLimit = Math.min(limit * 2, 96);
  const mangasPath =
    `/manga?limit=${Math.min(limit, 24)}&order[followedCount]=desc` +
    `&contentRating[]=safe&contentRating[]=suggestive` +
    `&hasAvailableChapters=true&availableTranslatedLanguage[]=pt-br&availableTranslatedLanguage[]=pt` +
    `&includes[]=cover_art`;

  const mangasJson = await cached(`upcoming-mangas:${mangasLimit}:${genre}`, 5 * 60 * 1000, () =>
    mdFetch(mangasPath),
  );
  const mangas = (mangasJson.data ?? []) as any[];

  // Se há busca por nome, filtrar mangás
  let filteredMangas = mangas;
  if (query) {
    const q = query.toLowerCase();
    filteredMangas = mangas.filter((m) => {
      const titleMap = m.attributes?.title as Record<string, string> | undefined;
      const title = Object.values(titleMap ?? {}).join(" ").toLowerCase();
      return title.includes(q);
    });
  }

  // Para cada mangá, buscar o capítulo mais recente
  const items: UpcomingChapter[] = [];
  for (const manga of filteredMangas) {
    const mangaId = manga.id;
    const coverRel = (manga.relationships ?? []).find((r: any) => r.type === "cover_art");
    const title = pickLocalized(manga.attributes?.title) || "Sem título";
    const description = pickLocalized(manga.attributes?.description);

    try {
      const feedPath =
        `/manga/${mangaId}/feed?limit=1&order[publishAt]=desc` +
        `&translatedLanguage[]=pt-br&translatedLanguage[]=pt` +
        `&contentRating[]=safe&contentRating[]=suggestive` +
        `&includes[]=scanlation_group`;

      const feedJson = await cached(`upcoming-feed:${mangaId}`, 5 * 60 * 1000, () =>
        mdFetch(feedPath),
      );
      const feedChapters = (feedJson.data ?? []) as any[];

      for (const chapter of feedChapters) {
        const a = chapter.attributes ?? {};
        const groupRel = (chapter.relationships ?? []).find(
          (r: any) => r.type === "scanlation_group",
        );

        items.push({
          chapterId: chapter.id,
          mangaId,
          mangaTitle: title,
          mangaDescription: description,
          cover: coverRel
            ? `https://uploads.mangadex.org/covers/${mangaId}/${coverRel.attributes?.["fileName"]}.256.jpg`
            : null,
          chapter: a.chapter ?? null,
          volume: a.volume ?? null,
          group: (groupRel?.attributes?.["name"] as string) ?? null,
          publishedAt: a.readableAt ?? a.publishAt ?? "",
          language: a.translatedLanguage ?? "pt-br",
          source: "MangaDex",
        });
      }
    } catch {
      // Se falhar para um mangá, segue para o próximo.
    }
  }

  // Ordenar por data de lançamento (mais recente primeiro)
  items.sort((a, b) => {
    const dateA = new Date(a.publishedAt ?? 0).getTime();
    const dateB = new Date(b.publishedAt ?? 0).getTime();
    return dateB - dateA;
  });

  return { items: items.slice(0, limit) };
}

export async function getCoverUrl(mangaId: string, fileName: string | undefined): string {
  if (!fileName) return "";
  return `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.512.jpg`;
}