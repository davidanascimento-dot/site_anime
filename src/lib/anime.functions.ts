/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerFn } from "@tanstack/react-start";

const API = "https://graphql.anilist.co";

export type StreamingLink = {
  site: string;
  url: string;
  color: string | null;
  icon: string | null;
};

export type AnimeSummary = {
  id: number;
  title: string;
  titleJp: string | null;
  synopsis: string;
  cover: string | null;
  banner: string | null;
  year: number | null;
  episodes: number | null;
  score: number | null;
  status: string | null;
  format: string | null;
  season: string | null;
  rating: string | null;
  genres: string[];
  studios: string[];
  trailerId: string | null;
  /** Plataformas licenciadas onde a obra está disponível. */
  streamingOn: StreamingLink[];
};

export type AnimeCharacter = {
  id: number;
  name: string;
  image: string | null;
  role: string | null;
};

export type AnimeRelation = {
  id: number;
  title: string;
  cover: string | null;
  format: string | null;
  relationType: string | null;
};

export type AnimeDetail = AnimeSummary & {
  duration: number | null;
  startDate: string | null;
  endDate: string | null;
  characters: AnimeCharacter[];
  relations: AnimeRelation[];
  /** Links oficiais de informação (site oficial, MAL, AniDB etc.). */
  infoLinks: { site: string; url: string }[];
};

export type AnimeEpisode = {
  id: number;
  title: string;
  aired: string | null;
  filler: boolean;
  recap: boolean;
  url: string | null;
  thumbnail?: string | null;
  site?: string | null;
};

const MEDIA_FIELDS = `
  id
  title { romaji english native }
  description(asHtml: false)
  coverImage { extraLarge large }
  bannerImage
  seasonYear
  season
  format
  duration
  episodes
  averageScore
  status
  isAdult
  genres
  startDate { year month day }
  endDate { year month day }
  studios(isMain: true) { nodes { name } }
  trailer { id site }
  externalLinks { site url type color icon }
`;

// ---------------------------------------------------------------------------
// Cache simples em memória (TTL) para respeitar o limite de ~90 req/min da
// AniList. Em workers/edge o cache é por instância — suficiente para uso normal.
// ---------------------------------------------------------------------------
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { t: number; v: unknown }>();

async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL_MS) return hit.v as T;
  const v = await fn();
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 300) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].t - b[1].t)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  return v;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function anilist(query: string, variables: Record<string, unknown>) {
  const key = `gql:${query}:${JSON.stringify(variables)}`;
  return cached(key, async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(API, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ query, variables }),
      });
      // 429 = limite de requisições: espera e tenta de novo.
      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after")) || 2;
        await sleep(Math.min(retryAfter, 5) * 1000 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`AniList ${res.status}`);
      const json = (await res.json()) as any;
      if (json.errors?.length) throw new Error(json.errors[0].message);
      return json.data;
    }
    throw new Error("AniList: limite de requisições atingido, tente novamente em instantes.");
  });
}

const STATUS_PT: Record<string, string> = {
  FINISHED: "Finalizado",
  RELEASING: "Em exibição",
  NOT_YET_RELEASED: "Em breve",
  CANCELLED: "Cancelado",
  HIATUS: "Em pausa",
};

const FORMAT_PT: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "TV curta",
  MOVIE: "Filme",
  SPECIAL: "Especial",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Clipe",
};

const SEASON_PT: Record<string, string> = {
  WINTER: "Inverno",
  SPRING: "Primavera",
  SUMMER: "Verão",
  FALL: "Outono",
};

function dateStr(d: any): string | null {
  if (!d?.year) return null;
  const m = String(d.month ?? 1).padStart(2, "0");
  const day = String(d.day ?? 1).padStart(2, "0");
  return `${d.year}-${m}-${day}`;
}

function mapAnime(a: any): AnimeSummary {
  const genres: string[] = a.genres ?? [];
  const rating = a.isAdult
    ? "+18"
    : genres.includes("Ecchi")
      ? "Adulto (16+)"
      : genres.some((g) => ["Action", "Horror", "Thriller", "Supernatural"].includes(g))
        ? "Leve (12+)"
        : "Livre (L)";
  return {
    id: a.id,
    title: a.title?.english ?? a.title?.romaji ?? "Sem título",
    titleJp: a.title?.native ?? a.title?.romaji ?? null,
    synopsis: (a.description ?? "").replace(/<[^>]+>/g, "").trim(),
    cover: a.coverImage?.extraLarge ?? a.coverImage?.large ?? null,
    banner: a.bannerImage ?? null,
    year: a.seasonYear ?? null,
    episodes: a.episodes ?? null,
    score: a.averageScore ? a.averageScore / 10 : null,
    status: STATUS_PT[a.status] ?? a.status ?? null,
    format: FORMAT_PT[a.format] ?? a.format ?? null,
    season: SEASON_PT[a.season] ?? null,
    rating,
    genres,
    studios: (a.studios?.nodes ?? []).map((s: any) => s.name),
    trailerId: a.trailer?.site === "youtube" ? (a.trailer.id ?? null) : null,
    streamingOn: ((a.externalLinks ?? []) as any[])
      .filter((l) => l?.type === "STREAMING" && typeof l.url === "string")
      .map((l) => ({
        site: String(l.site ?? "Serviço oficial"),
        url: String(l.url),
        color: l.color ?? null,
        icon: l.icon ?? null,
      })),
  };
}

function mapDetail(a: any): AnimeDetail {
  const base = mapAnime(a);
  return {
    ...base,
    duration: a.duration ?? null,
    startDate: dateStr(a.startDate),
    endDate: dateStr(a.endDate),
    characters: ((a.characters?.edges ?? []) as any[])
      .filter((e) => e?.node?.name?.full)
      .map((e) => ({
        id: e.node.id,
        name: e.node.name.full as string,
        image: e.node.image?.medium ?? null,
        role: e.role ?? null,
      })),
    relations: ((a.relations?.edges ?? []) as any[])
      .filter((e) => e?.node?.type === "ANIME" && e?.node?.title)
      .map((e) => ({
        id: e.node.id,
        title: e.node.title.english ?? e.node.title.romaji ?? "Sem título",
        cover: e.node.coverImage?.medium ?? null,
        format: FORMAT_PT[e.node.format] ?? e.node.format ?? null,
        relationType: RELATION_PT[e.relationType] ?? e.relationType ?? null,
      })),
    infoLinks: ((a.externalLinks ?? []) as any[])
      .filter((l) => l?.type === "INFO" && typeof l.url === "string")
      .map((l) => ({ site: String(l.site ?? "Mais informações"), url: String(l.url) })),
  };
}

const RELATION_PT: Record<string, string> = {
  SEQUEL: "Continuação",
  PREQUEL: "Antecessor",
  SIDE_STORY: "História paralela",
  SPIN_OFF: "Derivação",
  ALTERNATIVE: "Versão alternativa",
  ADAPTATION: "Adaptação",
  PARENT: "História principal",
  SUMMARY: "Resumo",
  CHARACTER: "Personagens em comum",
  OTHER: "Outra",
};

/** Faixas de classificação no estilo "Livre → +18". */
export const ANIME_RATINGS = {
  livre: "g",
  leve: "pg13",
  adulto: "r17",
  mais18: "rx",
} as const;

/** Listas para os filtros da interface. */
export const ANIME_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Ecchi",
  "Fantasy",
  "Horror",
  "Mahou Shoujo",
  "Mecha",
  "Music",
  "Mystery",
  "Psychological",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
] as const;

export const ANIME_FORMATS = [
  { value: "TV", label: "TV" },
  { value: "MOVIE", label: "Filme" },
  { value: "OVA", label: "OVA" },
  { value: "ONA", label: "ONA" },
  { value: "SPECIAL", label: "Especial" },
] as const;

export const ANIME_SEASONS = [
  { value: "WINTER", label: "Inverno" },
  { value: "SPRING", label: "Primavera" },
  { value: "SUMMER", label: "Verão" },
  { value: "FALL", label: "Outono" },
] as const;

const ANIME_STATUS = [
  { value: "RELEASING", label: "Em exibição" },
  { value: "FINISHED", label: "Finalizado" },
  { value: "NOT_YET_RELEASED", label: "Em breve" },
] as const;

export const ANIME_STATUS_OPTIONS = ANIME_STATUS;

export const searchAnime = createServerFn({ method: "GET" })
  .inputValidator(
    (input: {
      query?: string;
      page?: number;
      rating?: string;
      genre?: string;
      year?: number;
      season?: string;
      format?: string;
      status?: string;
    }) => ({
      query: (input.query ?? "").slice(0, 100),
      page: Math.max(1, Math.min(input.page ?? 1, 200)),
      rating: input.rating ?? "",
      genre: input.genre ?? "",
      year: input.year && input.year > 1900 && input.year < 2100 ? Math.trunc(input.year) : 0,
      season: ["WINTER", "SPRING", "SUMMER", "FALL"].includes(input.season ?? "")
        ? input.season
        : "",
      format: (ANIME_FORMATS as readonly { value: string }[]).some((f) => f.value === input.format)
        ? input.format
        : "",
      status: (ANIME_STATUS as readonly { value: string }[]).some((s) => s.value === input.status)
        ? input.status
        : "",
    }),
  )
  .handler(async ({ data }) => {
    const q = data.query.trim();
    const vars: Record<string, unknown> = { page: data.page, perPage: 24 };
    if (q) vars["search"] = q;
    if (data.genre) vars["genre"] = data.genre;
    if (data.year) vars["seasonYear"] = data.year;
    if (data.season) vars["season"] = data.season;
    if (data.format) vars["format"] = data.format;
    if (data.status) vars["status"] = data.status;

    // Mapeia a faixa escolhida para filtros do AniList.
    let isAdult: boolean | undefined;
    let genreIn: string[] | undefined;
    let genreNotIn: string[] | undefined;
    if (data.rating === "rx") isAdult = true;
    else if (data.rating === "r17") {
      isAdult = false;
      genreIn = ["Ecchi"];
    } else if (data.rating === "pg13") {
      isAdult = false;
      genreNotIn = ["Ecchi"];
    } else if (data.rating === "g") {
      isAdult = false;
      genreNotIn = ["Ecchi", "Horror", "Psychological"];
    }
    if (isAdult !== undefined) vars["isAdult"] = isAdult;
    if (genreIn) vars["genreIn"] = genreIn;
    if (genreNotIn) vars["genreNotIn"] = genreNotIn;

    const query = `
      query ($page: Int, $perPage: Int, $search: String, $isAdult: Boolean, $genreIn: [String], $genreNotIn: [String], $genre: String, $seasonYear: Int, $season: MediaSeason, $format: MediaFormat, $status: MediaStatus) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(
            type: ANIME
            search: $search
            isAdult: $isAdult
            genre_in: $genreIn
            genre_not_in: $genreNotIn
            genre: $genre
            seasonYear: $seasonYear
            season: $season
            format: $format
            status: $status
            sort: ${q ? "[SEARCH_MATCH, POPULARITY_DESC]" : "[POPULARITY_DESC]"}
          ) { ${MEDIA_FIELDS} }
        }
      }
    `;
    const d = await anilist(query, vars);
    return {
      page: data.page,
      hasNext: Boolean(d.Page.pageInfo.hasNextPage),
      items: (d.Page.media as any[]).map(mapAnime),
    };
  });

const DETAIL_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      ${MEDIA_FIELDS}
      characters(sort: [ROLE, RELEVANCE], perPage: 24) {
        edges { role node { id name { full } image { medium } } }
      }
      relations {
        edges { relationType node { id type title { romaji english } format coverImage { medium } } }
      }
    }
  }
`;

export const getAnime = createServerFn({ method: "GET" })
  .inputValidator((input: { id: number }) => ({ id: Number(input.id) }))
  .handler(async ({ data }) => {
    const d = await anilist(DETAIL_QUERY, { id: data.id });
    return mapDetail(d.Media);
  });

export const getAnimeEpisodes = createServerFn({ method: "GET" })
  .inputValidator((input: { id: number; page?: number }) => ({
    id: Number(input.id),
    page: Math.max(1, Math.min(input.page ?? 1, 100)),
  }))
  .handler(async ({ data }) => {
    const d = await anilist(
      `query ($id: Int) {
        Media(id: $id, type: ANIME) {
          episodes
          streamingEpisodes { title thumbnail url site }
        }
      }`,
      { id: data.id },
    );
    const streams = (d.Media?.streamingEpisodes ?? []) as any[];
    const numbered = streams.map((e, i) => {
      const m = /(?:episode|ep\.?|epis[óo]dio)\s*(\d+)/i.exec(String(e.title ?? ""));
      return { e, n: m?.[1] ? Number(m[1]) : i + 1 };
    });
    numbered.sort((a, b) => a.n - b.n);
    let items: AnimeEpisode[] = numbered.map(({ e, n }) => ({
      id: n,
      title: String(e.title ?? `Episódio ${n}`).replace(/^Episode\s*\d+\s*-\s*/i, "") || `Episódio ${n}`,
      aired: null,
      filler: false,
      recap: false,
      url: e.url ?? null,
      thumbnail: e.thumbnail ?? null,
      site: e.site ?? null,
    }));
    if (!items.length && d.Media?.episodes) {
      items = Array.from({ length: Math.min(d.Media.episodes, 500) }, (_, i) => ({
        id: i + 1,
        title: `Episódio ${i + 1}`,
        aired: null,
        filler: false,
        recap: false,
        url: null,
        thumbnail: null,
        site: null,
      }));
    }
    return { page: 1, hasNext: false, items };
  });

/** Vídeos disponíveis oficialmente (trailer no YouTube). */
export const getAnimeVideos = createServerFn({ method: "GET" })
  .inputValidator((input: { id: number }) => ({ id: Number(input.id) }))
  .handler(async ({ data }) => {
    const d = await anilist(
      `query ($id: Int) { Media(id: $id, type: ANIME) { title { romaji } trailer { id site } } }`,
      { id: data.id },
    );
    const t = d.Media?.trailer;
    if (!t || t.site !== "youtube" || !t.id) return [];
    return [{ title: `Trailer — ${d.Media.title?.romaji ?? ""}`.trim(), youtubeId: t.id as string }];
  });
