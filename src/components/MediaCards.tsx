import { Link } from "@tanstack/react-router";
import { Info, Play } from "lucide-react";
import type { AnimeSummary } from "@/lib/anime.functions";
import type { LatestUpdate } from "@/lib/manga.functions";
import type { FavoriteKind, ProgressEntry } from "@/lib/local-store";
import { clamp01, cleanDescription, timeAgo } from "@/lib/format";

type PosterCardProps = {
  kind: FavoriteKind;
  id: string;
  title: string;
  cover: string | null;
  subtitle?: string | null;
  badge?: string | null;
  rank?: number;
  fluid?: boolean;
};

export function PosterCard({
  kind,
  id,
  title,
  cover,
  subtitle,
  badge,
  rank,
  fluid,
}: PosterCardProps) {
  const to = kind === "anime" ? "/anime/$id" : "/manga/$id";

  return (
    <Link
      to={to}
      params={{ id }}
      className={`group block ${fluid ? "w-full" : "w-32 shrink-0 sm:w-36"}`}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-card ring-1 ring-white/5">
        {cover ? (
          <img
            src={cover}
            alt={`Capa de ${title}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-secondary to-card px-2 text-center text-[11px] text-muted-foreground">
            {title}
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/0 to-black/0" />

        {badge ? (
          <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">
            {badge}
          </span>
        ) : null}

        {rank ? (
          <span className="absolute bottom-1 left-2 text-3xl font-black italic leading-none text-white/90 drop-shadow">
            {rank}
          </span>
        ) : null}
      </div>

      <p className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug text-foreground/95">
        {title}
      </p>
      {subtitle ? (
        <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{subtitle}</p>
      ) : null}
    </Link>
  );
}

export function Row({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: { to: "/mangas" | "/animes" | "/favoritos"; label: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className ?? "mt-7"}>
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <h2 className="text-[17px] font-extrabold tracking-tight">{title}</h2>
        {action ? (
          <Link to={action.to} className="shrink-0 text-xs font-semibold text-primary">
            {action.label}
          </Link>
        ) : null}
      </div>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">{children}</div>
    </section>
  );
}

export function WideProgressCard({ entry }: { entry: ProgressEntry }) {
  const percent = Math.round(clamp01(entry.progress ?? 0) * 100);

  return (
    <a
      href={entry.href}
      className="group relative block w-64 shrink-0 overflow-hidden rounded-2xl bg-card ring-1 ring-white/5 sm:w-72"
    >
      <div className="aspect-video w-full overflow-hidden">
        {entry.cover ? (
          <img
            src={entry.cover}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-secondary via-card to-background" />
        )}
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />

      <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-black/40">
        <Play className="ml-0.5 h-5 w-5 fill-current" />
      </span>

      <div className="absolute inset-x-0 bottom-0 p-3">
        <p className="line-clamp-1 text-sm font-bold text-white">{entry.label}</p>
        <p className="mt-0.5 line-clamp-1 text-[11px] text-white/70">
          {entry.subtitle ?? (entry.kind === "anime" ? "Anime" : "Mangá")}
        </p>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </a>
  );
}

export function UpdateCard({ update }: { update: LatestUpdate }) {
  return (
    <Link
      to="/read/$chapterId"
      params={{ chapterId: update.chapterId }}
      search={{
        m: update.mangaId,
        cover: update.cover ?? undefined,
        title: update.mangaTitle,
      }}
      className="group block w-32 shrink-0 sm:w-36"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-card ring-1 ring-white/5">
        {update.cover ? (
          <img
            src={update.cover}
            alt={`Capa de ${update.mangaTitle}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-secondary to-card" />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/0 to-black/0" />
        <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
          Cap. {update.chapter ?? "?"}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug">
        {update.mangaTitle}
      </p>
      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
        {[update.group, timeAgo(update.publishedAt)].filter(Boolean).join(" · ")}
      </p>
    </Link>
  );
}

export function PosterSkeleton({ count = 6 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="w-32 shrink-0 sm:w-36">
          <div className="aspect-[2/3] animate-pulse rounded-2xl bg-white/5" />
          <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-white/5" />
          <div className="mt-1.5 h-2.5 w-1/2 animate-pulse rounded bg-white/5" />
        </div>
      ))}
    </>
  );
}

export function EmptyRow({ message }: { message: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-sm text-muted-foreground">
      {message}
    </p>
  );
}
