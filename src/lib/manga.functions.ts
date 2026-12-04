/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerFn } from "@tanstack/react-start";
import {
  chapterCoverage,
  chapterNumberKey,
  findChapterGaps,
  mergeChapterSources,
} from "./manga-chapters";
import type { ChapterCoverage, ChapterGap, ChapterItem } from "./manga-chapters";
export type { ChapterCoverage, ChapterGap, ChapterItem } from "./manga-chapters";

const API = "https://api.mangadex.org";
const USER_AGENT = "manga-portal/1.0 (+https://mangahub.local)";

// Idiomas buscados na MangaDex. Português tem prioridade; inglês/espanhol
// preenchem os buracos quando o capítulo não existe em PT.
const FEED_LANGUAGES = ["pt-br", "pt", "es", "en"] as const;
const FEED_LANGUAGE_QUERY = FEED_LANGUAGES.map((lang) => `&translatedLanguage[]=${lang}`).join("");

// Fonte secundária (PT) usada apenas quando a MangaDex ainda deixa buracos.
// O Comick é instável e pode estar fora do ar: toda chamada falha em silêncio.
const COMICK_API = "https://api.comick.io";
const COMICK_PREFIX = "cmk:";
const COMICK_LANGUAGES = ["pt-br", "pt"] as const;
const COMICK_TIMEOUT_MS = 4000;

// Fonte terciária (EN) para completar obras licenciadas que a MangaDex não tem.
// O Mangapill é estável hoje, mas continua sendo best-effort: se falhar, ignora.
const MANGAPILL_API = "https://mangapill.com";
const MANGAPILL_PREFIX = "mp:";
const MANGAPILL_TIMEOUT_MS = 8000;

export type MangaSummary = {
  id: string;
  title: string;
  altTitle: string | null;
  description: string;
  cover: string | null;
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
};

type Rel = { id: string; type: string; attributes?: Record<string, unknown> };

const ALL_RATINGS = ["safe", "suggestive", "erotica"] as const;
const RATINGS_QUERY = ALL_RATINGS.map((rating) => `&contentRating[]=${rating}`).join("");
const PT_LANGUAGES = "&translatedLanguage[]=pt-br&translatedLanguage[]=pt";
const COVER_INCLUDES = "&includes[]=cover_art&includes[]=author&includes[]=artist";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeUuid(value: unknown): string | null {
  return typeof value === "string" && UUID_RE.test(value) ? value : null;
}

/** Aceita IDs da MangaDex (UUID), do Comick (`cmk:<hid>`) e do Mangapill (`mp:<key>~<slug>`). */
function normalizeChapterId(value: unknown): string | null {
  const uuid = normalizeUuid(value);
  if (uuid) return uuid;
  if (typeof value === "string" && /^cmk:[A-Za-z0-9_-]+$/.test(value)) return value;
  if (typeof value === "string" && /^mp:[A-Za-z0-9-]+~[A-Za-z0-9._-]+$/.test(value)) return value;
  return null;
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

function coverUrl(mangaId: string, fileName: string | undefined): string | null {
  if (!fileName) return null;
  const raw = `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.512.jpg`;
  return `/api/public/img?url=${encodeURIComponent(raw)}`;
}

function mapManga(item: {
  id: string;
  attributes: Record<string, any>;
  relationships?: Rel[];
}): MangaSummary {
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

// ---------------------------------------------------------------------------
// Cache em memória com TTL. Evita repetir a mesma consulta a cada navegação e
// reduz o risco de 429 (limite de requisições da MangaDex).
// ---------------------------------------------------------------------------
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

  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${API}${path}`, {
        headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.status === 429 || res.status >= 500) {
        if (attempt < retries) {
          const retryAfter = Number(res.headers.get("retry-after")) || 1;
          await sleep(Math.min(retryAfter, 5) * 1000 * (attempt + 1));
          continue;
        }
      }

      if (!res.ok) {
        const detail = (await res.text()).slice(0, 200);
        throw new Error(`MangaDex ${res.status}: ${detail}`);
      }

      return (await res.json()) as any;
    } catch (error) {
      if (attempt < retries) {
        await sleep(400 * (attempt + 1));
        continue;
      }
      throw error instanceof Error ? error : new Error("MangaDex indisponível");
    }
  }
}

// ---------------------------------------------------------------------------
// Busca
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

/**
 * A MangaDex tem várias fichas para a mesma obra (normal, colorida, fan colored).
 * A busca mostra uma única ficha por obra para não parecer que faltam capítulos.
 */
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

/**
 * Resolve nomes de gênero (em qualquer idioma) para os IDs de tag da MangaDex.
 * O navegador de categorias usa isso para filtrar sem manter UUIDs fixos no app.
 */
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

export const searchManga = createServerFn({ method: "GET" })
  .inputValidator(
    (input: {
      query: string;
      offset?: number;
      limit?: number;
      ratings?: string[];
      genres?: string[];
    }) => ({
      query: (input.query ?? "").slice(0, 120),
      offset: Math.max(0, Math.min(input.offset ?? 0, 9900)),
      limit: Math.min(Math.max(input.limit ?? 24, 1), 48),
      ratings: (input.ratings ?? [...ALL_RATINGS]).filter((rating) =>
        (ALL_RATINGS as readonly string[]).includes(rating),
      ),
      genres: (Array.isArray(input.genres) ? input.genres : [])
        .filter((genre): genre is string => typeof genre === "string")
        .map((genre) => genre.slice(0, 60))
        .slice(0, 5),
    }),
  )
  .handler(async ({ data }) => {
    const q = data.query.trim();
    const order = q ? "&order[relevance]=desc" : "&order[followedCount]=desc";
    const ratings = (data.ratings.length ? data.ratings : ["safe"])
      .map((rating) => `&contentRating[]=${rating}`)
      .join("");
    const tagIds = await resolveMangaTagIds(data.genres);
    const tags = tagIds.length
      ? `${tagIds.map((id) => `&includedTags[]=${id}`).join("")}&includedTagsMode=AND`
      : "";

    const path =
      `/manga?limit=${data.limit}&offset=${data.offset}` +
      `${q ? `&title=${encodeURIComponent(q)}` : ""}${order}${ratings}${tags}${COVER_INCLUDES}` +
      `&hasAvailableChapters=true&availableTranslatedLanguage[]=pt-br&availableTranslatedLanguage[]=pt`;

    const json = await cached(`search:${path}`, 2 * 60 * 1000, () => mdFetch(path));
    const wantsDoujinshi = /doujinshi/i.test(q);
    const mapped = (json.data as any[])
      .map(mapManga)
      .filter((item) => wantsDoujinshi || !item.tags.some((tag) => /doujinshi|fanbook/i.test(tag)));
    const items = dedupeSearchItems(mapped);

    return {
      total: json.total as number,
      offset: data.offset,
      limit: data.limit,
      hasMore: data.offset + (json.data as any[]).length < (json.total as number),
      items,
    };
  });

/**
 * Capas de destaque para os cards de categoria do navegador de mangás.
 * Uma única chamada resolve as 10 categorias (em paralelo, com cache de 24h),
 * evitando que o navegador dispare dez buscas separadas ao abrir a página.
 */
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

function categoryCoverUrl(mangaId: string, fileName: string): string {
  const raw = `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.256.jpg`;
  return `/api/public/img?url=${encodeURIComponent(raw)}`;
}

export const getCategoryCovers = createServerFn({ method: "GET" })
  .inputValidator((input: { ids?: string[] } | undefined) => ({
    ids: Array.isArray(input?.ids) ? input.ids.filter((id) => typeof id === "string") : [],
  }))
  .handler(async (): Promise<Record<string, string | null>> => {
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
          const cover = (item?.relationships ?? []).find((r: Rel) => r.type === "cover_art");
          const fileName = cover?.attributes?.["fileName"] as string | undefined;
          return [id, item && fileName ? categoryCoverUrl(item.id, fileName) : null] as const;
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
  });

export const getManga = createServerFn({ method: "GET" })
  .inputValidator((input: { id: string }) => {
    const id = normalizeUuid(input.id);
    if (!id) throw new Error("ID de obra inválido");
    return { id };
  })
  .handler(async ({ data }) => {
    const json = await cached(`manga:${data.id}`, 10 * 60 * 1000, () =>
      mdFetch(`/manga/${data.id}?${COVER_INCLUDES.slice(1)}`),
    );
    return mapManga(json.data);
  });

// ---------------------------------------------------------------------------
// Capítulos
// ---------------------------------------------------------------------------
type ChapterFeedResult = {
  mangaId: string;
  total: number;
  offset: number;
  items: ChapterItem[];
  truncated: boolean;
  gaps: ChapterGap[];
  coverage: ChapterCoverage;
  currentIndex: number;
  previous: ChapterItem | null;
  next: ChapterItem | null;
};

type ChapterMeta = {
  id: string;
  mangaId: string | null;
  chapter: string | null;
  volume: string | null;
  title: string | null;
  language: string;
  pages: number;
  publishedAt: string;
  externalUrl: string | null;
  group: string | null;
  item: ChapterItem;
};

async function getChapterMeta(chapterId: string): Promise<ChapterMeta | null> {
  try {
    const json = await cached(`chapter:${chapterId}`, 10 * 60 * 1000, () =>
      mdFetch(`/chapter/${chapterId}?includes[]=manga&includes[]=scanlation_group`),
    );
    const chapter = json?.data;
    if (!chapter) return null;

    const a = chapter.attributes ?? {};
    const mangaRel = (chapter.relationships ?? []).find((r: Rel) => r.type === "manga");
    const groupRel = (chapter.relationships ?? []).find((r: Rel) => r.type === "scanlation_group");
    const group = (groupRel?.attributes?.["name"] as string) ?? null;

    return {
      id: chapter.id,
      mangaId: mangaRel?.id ?? null,
      chapter: a.chapter ?? null,
      volume: a.volume ?? null,
      title: a.title || null,
      language: a.translatedLanguage ?? "pt-br",
      pages: a.pages ?? 0,
      publishedAt: a.readableAt ?? a.publishAt ?? "",
      externalUrl: a.externalUrl ?? null,
      group,
      item: {
        id: chapter.id,
        chapter: a.chapter ?? null,
        volume: a.volume ?? null,
        title: a.title || null,
        language: a.translatedLanguage ?? "pt-br",
        pages: a.pages ?? 0,
        publishedAt: a.readableAt ?? a.publishAt ?? "",
        externalUrl: a.externalUrl ?? null,
        group,
        sourceIds: [chapter.id],
      },
    };
  } catch {
    return null;
  }
}

async function getMangaAttributes(mangaId: string): Promise<Record<string, any> | null> {
  try {
    const json = await cached(`manga-raw:${mangaId}`, 10 * 60 * 1000, () =>
      mdFetch(`/manga/${mangaId}`),
    );
    return json?.data?.attributes ?? null;
  } catch {
    return null;
  }
}

const VARIANT_RELATIONS = new Set(["colored", "alternate", "fan_colored", "monochrome"]);

/**
 * Encontra edições da mesma obra (normal, colorida, fan colored).
 * Primeiro usa as relações oficiais da MangaDex; depois tenta pelo título.
 */
async function findRelatedIds(mangaId: string): Promise<string[]> {
  const ids = new Set<string>();

  try {
    const relations = await cached(`relations:${mangaId}`, 10 * 60 * 1000, () =>
      mdFetch(`/manga/${mangaId}/relation?includes[]=manga`),
    );
    for (const relation of relations?.data ?? []) {
      const type = relation.attributes?.relation as string | undefined;
      if (!type || !VARIANT_RELATIONS.has(type)) continue;
      const manga = (relation.relationships ?? []).find((r: Rel) => r.type === "manga");
      if (manga?.id && manga.id !== mangaId) ids.add(manga.id);
    }
  } catch {
    // Relações são complementares; a lista principal continua válida.
  }

  try {
    const attributes = await getMangaAttributes(mangaId);
    if (attributes) {
      const titleMap = (attributes["title"] ?? {}) as Record<string, string>;
      const titles: string[] = [
        ...Object.values(titleMap),
        ...((attributes["altTitles"] ?? []) as Record<string, string>[]).flatMap((entry) =>
          Object.values(entry),
        ),
      ].filter((title): title is string => typeof title === "string" && title.length > 0);

      const bases = new Set(titles.map(baseTitle).filter(Boolean));
      const primary = String(titleMap["en"] ?? Object.values(titleMap)[0] ?? "").replace(
        VARIANT_SUFFIX,
        "",
      );
      if (primary && bases.size) {
        const query =
          `/manga?limit=100&title=${encodeURIComponent(primary)}` +
          `${RATINGS_QUERY}${PT_LANGUAGES}&hasAvailableChapters=true`;
        const result = await cached(`variants:${mangaId}:${primary}`, 10 * 60 * 1000, () =>
          mdFetch(query),
        );

        for (const candidate of result?.data ?? []) {
          if (candidate.id === mangaId) continue;
          const candidateTitles: string[] = Object.values(candidate.attributes?.title ?? {});
          if (!candidateTitles.some((title) => bases.has(baseTitle(title)))) continue;

          const tags = (candidate.attributes?.tags ?? [])
            .map((tag: any) => pickLocalized(tag?.attributes?.name))
            .join(" ");
          if (/doujinshi|fanbook/i.test(tags)) continue;

          ids.add(candidate.id);
          if (ids.size >= 5) break;
        }
      }
    }
  } catch {
    // Busca por título é apenas um complemento.
  }

  return [...ids].filter((id) => id !== mangaId).slice(0, 5);
}

async function fetchMangadexFeed(id: string) {
  const items: ChapterItem[] = [];
  let total = 0;
  let offset = 0;

  for (let page = 0; page < 20; page++) {
    const path =
      `/manga/${id}/feed?limit=500&offset=${offset}` +
      `${FEED_LANGUAGE_QUERY}` +
      `&order[chapter]=asc&order[volume]=asc` +
      `&includes[]=scanlation_group${RATINGS_QUERY}`;

    const json = await mdFetch(path);
    total = json.total as number;

    for (const chapter of json.data as any[]) {
      const a = chapter.attributes ?? {};
      const group = (chapter.relationships ?? []).find(
        (relation: Rel) => relation.type === "scanlation_group",
      );
      items.push({
        id: chapter.id,
        chapter: a.chapter ?? null,
        volume: a.volume ?? null,
        title: a.title || null,
        language: a.translatedLanguage,
        pages: a.pages ?? 0,
        publishedAt: a.readableAt ?? a.publishAt ?? "",
        externalUrl: a.externalUrl ?? null,
        group: (group?.attributes?.["name"] as string) ?? null,
        sourceIds: [chapter.id],
      });
    }

    offset += (json.data as any[]).length;
    if (offset >= total || (json.data as any[]).length === 0) break;
  }

  return { items, truncated: offset < total };
}

// ---------------------------------------------------------------------------
// Fonte secundária: Comick (PT). Best-effort — se estiver fora do ar, ignora.
// ---------------------------------------------------------------------------
function isComickChapterId(id: string): boolean {
  return id.startsWith(COMICK_PREFIX);
}

function comickChapterId(hid: string): string {
  return `${COMICK_PREFIX}${hid}`;
}

async function comickFetch(path: string): Promise<any | null> {
  try {
    const res = await fetch(`${COMICK_API}${path}`, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(COMICK_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return (await res.json()) as any;
  } catch {
    return null;
  }
}

/** Títulos da obra ordenados por utilidade de busca (inglês/romaji primeiro). */
function collectTitles(attributes: Record<string, any> | null): string[] {
  if (!attributes) return [];
  const titleMap = (attributes["title"] ?? {}) as Record<string, string>;
  const altTitles = (attributes["altTitles"] ?? []) as Record<string, string>[];

  const pairs: Array<{ lang: string; title: string }> = [];
  const add = (lang: string, value: unknown) => {
    if (typeof value === "string" && value.trim()) pairs.push({ lang, title: value.trim() });
  };
  for (const [lang, value] of Object.entries(titleMap)) add(lang, value);
  for (const entry of altTitles) for (const [lang, value] of Object.entries(entry)) add(lang, value);

  const priority = ["en", "ja-ro", "pt-br", "pt", "es", "es-la", "ja"];
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const lang of priority) {
    for (const pair of pairs) {
      if (pair.lang !== lang || seen.has(pair.title)) continue;
      seen.add(pair.title);
      ordered.push(pair.title);
    }
  }
  for (const pair of pairs) {
    if (seen.has(pair.title)) continue;
    seen.add(pair.title);
    ordered.push(pair.title);
  }
  return ordered;
}

type ComickManga = { hid: string; slug: string; title: string };

/** Encontra a ficha do Comick pelo título (ou título alternativo) da obra. */
async function findComickManga(titles: string[]): Promise<ComickManga | null> {
  const bases = new Set(titles.map(baseTitle).filter(Boolean));
  if (!bases.size) return null;

  const query = titles[0]!;
  const json = await cached(`comick-search:${baseTitle(query)}`, 30 * 60 * 1000, () =>
    comickFetch(`/v1.0/search?q=${encodeURIComponent(query)}&limit=8`),
  );
  const list: any[] = Array.isArray(json) ? json : (json?.data ?? []);

  for (const item of list) {
    const hid = item?.hid ?? item?.slug;
    if (!hid) continue;
    const candidates: string[] = [
      item?.title,
      ...((item?.md_titles ?? []) as any[]).map((entry) => entry?.title),
    ].filter((value): value is string => typeof value === "string" && value.length > 0);

    if (candidates.some((candidate) => bases.has(baseTitle(candidate)))) {
      return {
        hid: String(hid),
        slug: String(item?.slug ?? hid),
        title: candidates[0] ?? query,
      };
    }
  }
  return null;
}

/** Lista os capítulos em PT do Comick e converte para o formato do app. */
async function fetchComickChapters(manga: ComickManga): Promise<ChapterItem[]> {
  const items: ChapterItem[] = [];

  for (const lang of COMICK_LANGUAGES) {
    const json = await cached(`comick-chapters:${manga.hid}:${lang}`, 10 * 60 * 1000, () =>
      comickFetch(
        `/manga/${manga.hid}/chapters?lang=${encodeURIComponent(lang)}&limit=500&page=1&chap-order=1`,
      ),
    );
    const list: any[] = json?.chapters ?? json?.data ?? [];

    for (const chapter of list) {
      const hid = chapter?.hid ?? chapter?.id;
      const number = chapter?.chap != null ? String(chapter.chap) : null;
      if (!hid || !number) continue;
      const id = comickChapterId(String(hid));
      items.push({
        id,
        chapter: number,
        volume: chapter?.vol != null ? String(chapter.vol) : null,
        title: chapter?.title || null,
        language: (chapter?.lang ?? lang) as string,
        // Não sabemos o total de páginas antes de abrir; marcamos como legível
        // para preencher o buraco. Se falhar ao abrir, o leitor mostra o erro.
        pages: 1,
        publishedAt: chapter?.created_at ?? chapter?.publish_at ?? "",
        externalUrl: null,
        group: chapter?.group_name ?? null,
        sourceIds: [id],
      });
    }
  }

  return items;
}

// ---------------------------------------------------------------------------
// Fonte terciária: Mangapill (EN). Best-effort — usada só para fechar buracos.
// ---------------------------------------------------------------------------
type AggregatorManga = { id: string; slug: string; title: string; titles: string[] };

function isMangapillChapterId(id: string): boolean {
  return id.startsWith(MANGAPILL_PREFIX);
}

function mangapillChapterId(key: string, slug: string): string {
  return `${MANGAPILL_PREFIX}${key}~${slug}`;
}

function parseMangapillChapterId(id: string): { key: string; slug: string } | null {
  if (!isMangapillChapterId(id)) return null;
  const body = id.slice(MANGAPILL_PREFIX.length);
  const separator = body.indexOf("~");
  if (separator <= 0) return null;
  return { key: body.slice(0, separator), slug: body.slice(separator + 1) };
}

async function mangapillFetch(path: string): Promise<string | null> {
  try {
    const res = await fetch(`${MANGAPILL_API}${path}`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        Referer: `${MANGAPILL_API}/`,
      },
      signal: AbortSignal.timeout(MANGAPILL_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/** Extrai os resultados de busca (id, slug e títulos) do HTML do Mangapill. */
function parseMangapillSearch(html: string): AggregatorManga[] {
  const results = new Map<string, AggregatorManga>();
  const linkRe = /href="\/manga\/(\d+)\/([^"]+)"/g;
  let match: RegExpExecArray | null;

  while ((match = linkRe.exec(html))) {
    const id = match[1]!;
    const slug = match[2]!;
    if (results.has(id)) continue;

    // O bloco do card tem o título principal e, logo abaixo, o alternativo.
    const window = html.slice(match.index, match.index + 1200);
    const primary = window.match(/<div class="mt-3[^"]*">([^<]+)<\/div>/)?.[1];
    const secondary = window.match(/<div class="line-clamp-2 text-xs[^"]*">([^<]+)<\/div>/)?.[1];
    const title = (primary ?? secondary ?? slug.replace(/-/g, " ")).trim();
    const titles = [primary, secondary, slug.replace(/-/g, " ")]
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value));

    results.set(id, { id, slug, title, titles });
  }

  return [...results.values()];
}

/** Encontra a ficha do Mangapill pelo título (ou título alternativo) da obra. */
async function findMangapillManga(titles: string[]): Promise<AggregatorManga | null> {
  const bases = new Set(titles.map(baseTitle).filter(Boolean));
  if (!bases.size) return null;

  const query = titles[0]!;
  const html = await cached(`mangapill-search:${baseTitle(query)}`, 30 * 60 * 1000, () =>
    mangapillFetch(`/search?q=${encodeURIComponent(query)}`),
  );
  if (!html) return null;

  const results = parseMangapillSearch(html);
  if (!results.length) return null;

  // 1) Casamento exato por título principal ou alternativo.
  for (const result of results) {
    const names = [...result.titles, result.slug.replace(/-/g, " ")];
    if (names.some((name) => bases.has(baseTitle(name)))) return result;
  }

  // 2) Se a busca retornou uma única obra, ela é a melhor aposta.
  if (results.length === 1) return results[0]!;

  // 3) Casamento parcial: escolhe o resultado com mais palavras em comum.
  const queryTokens = new Set(baseTitle(query).split(" ").filter(Boolean));
  let best: { manga: AggregatorManga; score: number } | null = null;
  for (const result of results) {
    const score = Math.max(
      ...result.titles.map((name) => {
        const tokens = new Set(baseTitle(name).split(" ").filter(Boolean));
        let overlap = 0;
        for (const token of queryTokens) if (tokens.has(token)) overlap++;
        return queryTokens.size ? overlap / queryTokens.size : 0;
      }),
    );
    if (score >= 0.6 && (!best || score > best.score)) best = { manga: result, score };
  }

  return best?.manga ?? null;
}

/** Lista os capítulos do Mangapill e converte para o formato do app. */
async function fetchMangapillChapters(manga: AggregatorManga): Promise<ChapterItem[]> {
  const html = await cached(`mangapill-chapters:${manga.id}`, 10 * 60 * 1000, () =>
    mangapillFetch(`/manga/${manga.id}/${manga.slug}`),
  );
  if (!html) return [];

  const items: ChapterItem[] = [];
  const seen = new Set<string>();
  const linkRe = /href="\/chapters\/([^"/]+)\/([^"]+)"/g;
  let match: RegExpExecArray | null;

  while ((match = linkRe.exec(html))) {
    const key = match[1]!;
    const slug = match[2]!;
    const id = mangapillChapterId(key, slug);
    if (seen.has(id)) continue;
    seen.add(id);

    const numberMatch = slug.match(/chapter[-_]?([0-9]+(?:\.[0-9]+)?)/i);
    const number = numberMatch?.[1] ?? null;

    items.push({
      id,
      chapter: number,
      volume: null,
      title: null,
      // O Mangapill publica em inglês; o selo EN deixa isso explícito.
      language: "en",
      // Não sabemos a contagem antes de abrir; 1 marca como legível e o leitor
      // mostra a contagem real depois de carregar.
      pages: 1,
      publishedAt: "",
      externalUrl: null,
      group: "Mangapill",
      sourceIds: [id],
    });
  }

  return items;
}

/** Extrai as páginas de um capítulo do Mangapill. */
async function getMangapillChapterPages(chapterId: string) {
  const parsed = parseMangapillChapterId(chapterId);
  if (!parsed) throw new Error("Capítulo não encontrado");

  const html = await cached(`mangapill-pages:${chapterId}`, 5 * 60 * 1000, () =>
    mangapillFetch(`/chapters/${parsed.key}/${parsed.slug}`),
  );
  if (!html) throw new Error("Capítulo não encontrado");

  const urls: string[] = [];
  const imgRe = /<img[^>]+class="[^"]*js-page[^"]*"[^>]+(?:data-src|src)="(https?:\/\/[^"]+)"/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRe.exec(html))) urls.push(match[1]!);

  const numberMatch = parsed.slug.match(/chapter[-_]?([0-9]+(?:\.[0-9]+)?)/i);

  return {
    externalUrl: null,
    pages: urls.map((url) => `/api/public/img?url=${encodeURIComponent(url)}`),
    pageCount: urls.length,
    chapter: numberMatch?.[1] ?? null,
    volume: null,
    title: null,
    language: "en",
    mangaId: null,
  };
}

async function buildChapterFeed(mangaId: string): Promise<{
  items: ChapterItem[];
  truncated: boolean;
  gaps: ChapterGap[];
  coverage: ChapterCoverage;
}> {
  return cached(`feed-merged-v4:${mangaId}`, 5 * 60 * 1000, async () => {
    const related = await findRelatedIds(mangaId);
    const ids = [mangaId, ...related];

    const feeds = await Promise.all(
      ids.map((id) =>
        fetchMangadexFeed(id).catch(() => ({ items: [] as ChapterItem[], truncated: false })),
      ),
    );

    const mangadexItems = feeds.flatMap((feed) => feed.items);
    const truncated = feeds.some((feed) => feed.truncated);

    // 1) MangaDex: PT primeiro, EN/ES preenchem buracos.
    let items = mergeChapterSources(mangadexItems);

    const needsMore = () =>
      findChapterGaps(items).length > 0 || chapterCoverage(items).ratio < 0.95;

    if (needsMore()) {
      const titles = collectTitles(await getMangaAttributes(mangaId));

      if (titles.length) {
        // 2) Comick (PT) e 3) Mangapill (EN) rodam em paralelo. Cada um falha
        // em silêncio; o que responder é mesclado. Mangapill cobre obras
        // licenciadas que a MangaDex não possui.
        const [comick, mangapill] = await Promise.allSettled([
          (async () => {
            const manga = await findComickManga(titles);
            return manga ? fetchComickChapters(manga) : [];
          })(),
          (async () => {
            const manga = await findMangapillManga(titles);
            return manga ? fetchMangapillChapters(manga) : [];
          })(),
        ]);

        const extra = [
          ...(comick.status === "fulfilled" ? comick.value : []),
          ...(mangapill.status === "fulfilled" ? mangapill.value : []),
        ];
        if (extra.length) items = mergeChapterSources([...items, ...extra]);
      }
    }

    return {
      items,
      truncated,
      gaps: findChapterGaps(items),
      coverage: chapterCoverage(items),
    };
  });
}

export const getChapters = createServerFn({ method: "GET" })
  .inputValidator((input: { id?: string; chapterId?: string }) => ({
    id: normalizeUuid(input.id),
    chapterId: normalizeChapterId(input.chapterId),
  }))
  .handler(async ({ data }): Promise<ChapterFeedResult> => {
    let mangaId = data.id;
    let meta: ChapterMeta | null = null;

    // Capítulos do Comick/Mangapill usam IDs próprios e não têm metadados na MangaDex.
    if (
      data.chapterId &&
      !isComickChapterId(data.chapterId) &&
      !isMangapillChapterId(data.chapterId)
    ) {
      meta = await getChapterMeta(data.chapterId);
      if (!meta) throw new Error("Capítulo não encontrado");
      mangaId = mangaId ?? meta.mangaId;
    }

    if (!mangaId) throw new Error("Obra não informada");

    const feed = await buildChapterFeed(mangaId);
    const items = [...feed.items];
    let currentIndex = -1;

    if (data.chapterId) {
      currentIndex = items.findIndex(
        (item) => item.id === data.chapterId || item.sourceIds.includes(data.chapterId!),
      );

      // Alguns links antigos apontam para uma scan que foi unificada. Nesse caso
      // localizamos pelo número do capítulo para não perder a navegação.
      if (currentIndex < 0 && meta?.chapter) {
        const key = chapterNumberKey(meta.chapter);
        currentIndex = items.findIndex((item) => chapterNumberKey(item.chapter) === key);
      }

      // Se o capítulo nem consta no feed em português, ainda assim o incluímos
      // para que "anterior/próximo" funcione a partir dele.
      if (currentIndex < 0 && meta) {
        items.push(meta.item);
        items.sort((a, b) => {
          const byChapter = (a.chapter ?? "").localeCompare(b.chapter ?? "", "pt-BR", {
            numeric: true,
          });
          if (byChapter !== 0) return byChapter;
          return (a.volume ?? "").localeCompare(b.volume ?? "", "pt-BR", {
            numeric: true,
          });
        });
        currentIndex = items.findIndex((item) => item.id === meta!.id);
      }
    }

    return {
      mangaId,
      total: items.length,
      offset: 0,
      items,
      truncated: feed.truncated,
      gaps: feed.gaps,
      coverage: chapterCoverage(items),
      currentIndex,
      previous: currentIndex > 0 ? (items[currentIndex - 1] ?? null) : null,
      next:
        currentIndex >= 0 && currentIndex + 1 < items.length
          ? (items[currentIndex + 1] ?? null)
          : null,
    };
  });

function normalizeComickImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (typeof entry === "string") {
        return entry.startsWith("http") ? entry : `https://meo.comick.pictures/${entry}`;
      }
      const value = entry?.url ?? entry?.b2key ?? entry?.path ?? "";
      if (!value) return "";
      const text = String(value);
      return text.startsWith("http") ? text : `https://meo.comick.pictures/${text}`;
    })
    .filter((url): url is string => url.length > 0);
}

async function getComickChapterPages(chapterId: string) {
  const hid = chapterId.slice(COMICK_PREFIX.length);
  const json = await cached(`comick-images:${hid}`, 5 * 60 * 1000, () =>
    comickFetch(`/chapter/${hid}/get_images`),
  );
  const chapter = json?.chapter ?? json ?? {};
  const raw = chapter?.images ?? chapter?.md_images ?? json?.images ?? [];
  const urls = normalizeComickImages(raw);

  return {
    externalUrl: null,
    pages: urls.map((url) => `/api/public/img?url=${encodeURIComponent(url)}`),
    pageCount: urls.length,
    chapter: chapter?.chap != null ? String(chapter.chap) : null,
    volume: chapter?.vol != null ? String(chapter.vol) : null,
    title: chapter?.title ?? null,
    language: chapter?.lang ?? "pt-br",
    mangaId: null,
  };
}

export const getChapterPages = createServerFn({ method: "GET" })
  .inputValidator((input: { chapterId: string }) => {
    const chapterId = normalizeChapterId(input.chapterId);
    if (!chapterId) throw new Error("ID de capítulo inválido");
    return { chapterId };
  })
  .handler(async ({ data }) => {
    if (isMangapillChapterId(data.chapterId)) {
      return getMangapillChapterPages(data.chapterId);
    }
    if (isComickChapterId(data.chapterId)) {
      return getComickChapterPages(data.chapterId);
    }

    const meta = await getChapterMeta(data.chapterId);
    if (!meta) throw new Error("Capítulo não encontrado");

    if (meta.externalUrl) {
      return {
        externalUrl: meta.externalUrl,
        pages: [] as string[],
        pageCount: 0,
        chapter: meta.chapter,
        volume: meta.volume,
        title: meta.title,
        language: meta.language,
        mangaId: meta.mangaId,
      };
    }

    const home = await cached(`at-home:${data.chapterId}`, 5 * 60 * 1000, () =>
      mdFetch(`/at-home/server/${data.chapterId}`),
    );
    const base = home.baseUrl as string;
    const hash = home.chapter?.hash as string;

    const dataFiles = (home.chapter?.data as string[] | undefined) ?? [];
    const saverFiles = (home.chapter?.dataSaver as string[] | undefined) ?? [];
    // Preferimos sempre a versão "data-saver" (arquivos menores) porque o
    // leitor mostra as páginas na largura da tela — a diferença visual é
    // mínima e o carregamento fica bem mais rápido, principalmente no celular.
    const useSaver = saverFiles.length > 0;
    const files = useSaver ? saverFiles : dataFiles;
    const folder = useSaver ? "data-saver" : "data";

    return {
      externalUrl: null,
      pages: files.map(
        (file) => `/api/public/img?url=${encodeURIComponent(`${base}/${folder}/${hash}/${file}`)}`,
      ),
      pageCount: files.length,
      chapter: meta.chapter,
      volume: meta.volume,
      title: meta.title,
      language: meta.language,
      mangaId: meta.mangaId,
    };
  });

// ---------------------------------------------------------------------------
// Atualizações (para a home)
// ---------------------------------------------------------------------------
export type LatestUpdate = {
  chapterId: string;
  mangaId: string;
  mangaTitle: string;
  cover: string | null;
  chapter: string | null;
  volume: string | null;
  group: string | null;
  publishedAt: string;
  language: string;
};

export const getLatestUpdates = createServerFn({ method: "GET" })
  .inputValidator((input: { limit?: number } | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 18, 1), 36),
  }))
  .handler(async ({ data }) => {
    // A home mostra as atualizações logo de cara, então ficamos só no livre/leve.
    const path =
      `/chapter?limit=${data.limit}&order[readableAt]=desc` +
      `&translatedLanguage[]=pt-br&translatedLanguage[]=pt` +
      `&contentRating[]=safe&contentRating[]=suggestive` +
      `&includes[]=manga&includes[]=scanlation_group` +
      `&includeExternalUrl=0`;

    const json = await cached(`latest:${data.limit}`, 2 * 60 * 1000, () => mdFetch(path));
    const chapters = (json.data ?? []) as any[];

    const mangaIds = [
      ...new Set(
        chapters
          .map((chapter) => (chapter.relationships ?? []).find((r: Rel) => r.type === "manga")?.id)
          .filter((id): id is string => typeof id === "string"),
      ),
    ];

    const mangaById = new Map<string, any>();
    if (mangaIds.length) {
      try {
        const idsQuery = mangaIds.map((id) => `&ids[]=${id}`).join("");
        const mangas = await cached(`latest-mangas:${mangaIds.join(",")}`, 5 * 60 * 1000, () =>
          mdFetch(`/manga?limit=100${idsQuery}&includes[]=cover_art`),
        );
        for (const manga of mangas?.data ?? []) mangaById.set(manga.id, manga);
      } catch {
        // Capas são opcionais.
      }
    }

    const seen = new Set<string>();
    const items: LatestUpdate[] = [];
    for (const chapter of chapters) {
      const a = chapter.attributes ?? {};
      const mangaRel = (chapter.relationships ?? []).find((r: Rel) => r.type === "manga");
      const groupRel = (chapter.relationships ?? []).find(
        (r: Rel) => r.type === "scanlation_group",
      );
      if (!mangaRel?.id) continue;
      if (seen.has(mangaRel.id)) continue;
      seen.add(mangaRel.id);

      const manga = mangaById.get(mangaRel.id);
      const coverRel = (manga?.relationships ?? []).find((r: Rel) => r.type === "cover_art");
      const title = manga
        ? pickLocalized(manga.attributes?.title)
        : pickLocalized(mangaRel.attributes?.title);

      items.push({
        chapterId: chapter.id,
        mangaId: mangaRel.id,
        mangaTitle: title || "Sem título",
        cover: manga
          ? coverUrl(manga.id, coverRel?.attributes?.["fileName"] as string | undefined)
          : null,
        chapter: a.chapter ?? null,
        volume: a.volume ?? null,
        group: (groupRel?.attributes?.["name"] as string) ?? null,
        publishedAt: a.readableAt ?? a.publishAt ?? "",
        language: a.translatedLanguage ?? "pt-br",
      });
    }

    return { items };
  });

// ---------------------------------------------------------------------------
// Próximos capítulos (lançamentos recentes)
// ---------------------------------------------------------------------------
export type LatestChapter = {
  chapterId: string;
  mangaId: string;
  mangaTitle: string;
  cover: string | null;
  chapter: string | null;
  volume: string | null;
  group: string | null;
  publishedAt: string;
  language: string;
};

export const getLatestChapters = createServerFn({ method: "GET" })
  .inputValidator((input: { limit?: number } | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 12, 1), 24),
  }))
  .handler(async ({ data }) => {
    const path =
      `/chapter?limit=${data.limit}&order[publishAt]=desc` +
      `&translatedLanguage[]=pt-br&translatedLanguage[]=pt` +
      `&contentRating[]=safe&contentRating[]=suggestive` +
      `&includes[]=manga&includes[]=scanlation_group` +
      `&includeExternalUrl=0`;

    const json = await cached(`latest-chapters:${data.limit}`, 2 * 60 * 1000, () => mdFetch(path));
    const chapters = (json.data ?? []) as any[];

    const mangaIds = [
      ...new Set(
        chapters
          .map((chapter) => (chapter.relationships ?? []).find((r: Rel) => r.type === "manga")?.id)
          .filter((id): id is string => typeof id === "string"),
      ),
    ];

    const mangaById = new Map<string, any>();
    if (mangaIds.length) {
      try {
        const idsQuery = mangaIds.map((id) => `&ids[]=${id}`).join("");
        const mangas = await cached(`latest-chapters-mangas:${mangaIds.join(",")}`, 5 * 60 * 1000, () =>
          mdFetch(`/manga?limit=100${idsQuery}&includes[]=cover_art`),
        );
        for (const manga of mangas?.data ?? []) mangaById.set(manga.id, manga);
      } catch {
        // Capas são opcionais.
      }
    }

    const items: LatestChapter[] = [];
    for (const chapter of chapters) {
      const a = chapter.attributes ?? {};
      const mangaRel = (chapter.relationships ?? []).find((r: Rel) => r.type === "manga");
      const groupRel = (chapter.relationships ?? []).find(
        (r: Rel) => r.type === "scanlation_group",
      );
      if (!mangaRel?.id) continue;

      const manga = mangaById.get(mangaRel.id);
      const coverRel = (manga?.relationships ?? []).find((r: Rel) => r.type === "cover_art");
      const title = manga
        ? pickLocalized(manga.attributes?.title)
        : pickLocalized(mangaRel.attributes?.title);

      items.push({
        chapterId: chapter.id,
        mangaId: mangaRel.id,
        mangaTitle: title || "Sem título",
        cover: manga
          ? coverUrl(manga.id, coverRel?.attributes?.["fileName"] as string | undefined)
          : null,
        chapter: a.chapter ?? null,
        volume: a.volume ?? null,
        group: (groupRel?.attributes?.["name"] as string) ?? null,
        publishedAt: a.readableAt ?? a.publishAt ?? "",
        language: a.translatedLanguage ?? "pt-br",
      });
    }

    return { items };
  });

// ---------------------------------------------------------------------------
// Próximos capítulos (lançamentos com filtro por categoria)
// ---------------------------------------------------------------------------
export type UpcomingChapter = {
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
};

export const getUpcomingChapters = createServerFn({ method: "GET" })
  .inputValidator((input: { limit?: number; genre?: string; query?: string } | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 24, 1), 48),
    genre: input?.genre ?? "",
    query: input?.query ?? "",
  }))
  .handler(async ({ data }) => {
    const path =
      `/chapter?limit=${data.limit}&order[publishAt]=desc` +
      `&translatedLanguage[]=pt-br&translatedLanguage[]=pt` +
      `&contentRating[]=safe&contentRating[]=suggestive` +
      `&includes[]=manga&includes[]=scanlation_group` +
      `&includeExternalUrl=0`;

    const json = await cached(`upcoming-chapters:${data.limit}:${data.genre}:${data.query}`, 5 * 60 * 1000, () =>
      mdFetch(path),
    );
    const chapters = (json.data ?? []) as any[];

    // Se há busca por nome de mangá, filtrar capítulos cujo título do mangá contém a busca
    if (data.query) {
      const q = data.query.toLowerCase();
      const filteredChapters = chapters.filter((chapter) => {
        const mangaRel = (chapter.relationships ?? []).find((r: Rel) => r.type === "manga");
        if (!mangaRel?.attributes?.title) return false;
        const titleMap = mangaRel.attributes.title as Record<string, string>;
        const title = Object.values(titleMap).join(" ").toLowerCase();
        return title.includes(q);
      });
      chapters.length = 0;
      chapters.push(...filteredChapters);
    }

    const mangaIds = [
      ...new Set(
        chapters
          .map((chapter) => (chapter.relationships ?? []).find((r: Rel) => r.type === "manga")?.id)
          .filter((id): id is string => typeof id === "string"),
      ),
    ];

    const mangaById = new Map<string, any>();
    if (mangaIds.length) {
      try {
        const idsQuery = mangaIds.map((id) => `&ids[]=${id}`).join("");
        const mangas = await cached(`upcoming-chapters-mangas:${mangaIds.join(",")}`, 5 * 60 * 1000, () =>
          mdFetch(`/manga?limit=100${idsQuery}&includes[]=cover_art`),
        );
        for (const manga of mangas?.data ?? []) mangaById.set(manga.id, manga);
      } catch {
        // Capas são opcionais.
      }
    }

    const items: UpcomingChapter[] = [];
    for (const chapter of chapters) {
      const a = chapter.attributes ?? {};
      const mangaRel = (chapter.relationships ?? []).find((r: Rel) => r.type === "manga");
      const groupRel = (chapter.relationships ?? []).find(
        (r: Rel) => r.type === "scanlation_group",
      );
      if (!mangaRel?.id) continue;

      const manga = mangaById.get(mangaRel.id);
      const coverRel = (manga?.relationships ?? []).find((r: Rel) => r.type === "cover_art");
      const title = manga
        ? pickLocalized(manga.attributes?.title)
        : pickLocalized(mangaRel.attributes?.title);
      const description = manga ? pickLocalized(manga.attributes?.description) : null;

      items.push({
        chapterId: chapter.id,
        mangaId: mangaRel.id,
        mangaTitle: title || "Sem título",
        mangaDescription: description,
        cover: manga
          ? coverUrl(manga.id, coverRel?.attributes?.["fileName"] as string | undefined)
          : null,
        chapter: a.chapter ?? null,
        volume: a.volume ?? null,
        group: (groupRel?.attributes?.["name"] as string) ?? null,
        publishedAt: a.readableAt ?? a.publishAt ?? "",
        language: a.translatedLanguage ?? "pt-br",
        source: "MangaDex",
      });
    }

    return { items };
  });
