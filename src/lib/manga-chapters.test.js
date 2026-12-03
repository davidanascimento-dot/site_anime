import { describe, expect, test } from "bun:test";
import { findChapterGaps, mergeChapterSources, portugueseChapters } from "./manga-chapters";

const chapter = (id, number, language = "pt-br", extra = {}) => ({
  id,
  chapter: number,
  language,
  volume: "1",
  title: null,
  pages: 20,
  publishedAt: "2026-01-01",
  externalUrl: null,
  group: null,
  sourceIds: [id],
  ...extra,
});

describe("Portuguese chapter list", () => {
  test("includes Brazilian and European Portuguese only", () => {
    expect(
      portugueseChapters([
        chapter("br", "1"),
        chapter("pt", "2", "pt"),
        chapter("en", "3", "en"),
        chapter("ja", "4", "ja"),
      ]).map((c) => c.id),
    ).toEqual(["br", "pt"]);
  });
  test("counts unique chapters, preferring pt-br and retaining navigation aliases", () => {
    const items = portugueseChapters([
      chapter("pt", "01", "pt"),
      chapter("br", "1"),
      chapter("scan", "1", "pt-br", { volume: null }),
      chapter("second", "2"),
    ]);
    expect(items.length).toBe(2);
    expect(items[0]?.id).toBe("br");
    expect(items[0]?.sourceIds).toEqual(["pt", "br", "scan"]);
  });
  test("orders chapter numbers numerically without renumbering or losing decimals", () => {
    expect(
      portugueseChapters([
        chapter("10", "10"),
        chapter("2", "2"),
        chapter("1.5", "1.5"),
        chapter("1", "1"),
      ]).map((c) => c.chapter),
    ).toEqual(["1", "1.5", "2", "10"]);
  });
  test("excludes unavailable chapters but retains external readings and distinct specials", () => {
    expect(
      portugueseChapters([
        chapter("empty", "1", "pt-br", { pages: 0 }),
        chapter("official", "2", "pt-br", {
          pages: 0,
          externalUrl: "https://mangaplus.shueisha.co.jp/",
        }),
        chapter("special1", null),
        chapter("special2", null),
      ]).map((c) => c.id),
    ).toEqual(["special1", "special2", "official"]);
  });
  test("does not truncate large chapter lists", () => {
    expect(
      portugueseChapters(Array.from({ length: 2100 }, (_, i) => chapter(`id-${i}`, String(i + 1))))
        .length,
    ).toBe(2100);
  });
  test("prefers a readable scan over an external-only chapter with the same number", () => {
    const items = portugueseChapters([
      chapter("external", "1", "pt-br", {
        pages: 0,
        externalUrl: "https://mangaplus.shueisha.co.jp/",
      }),
      chapter("scan", "1", "pt", { pages: 18 }),
    ]);
    expect(items.length).toBe(1);
    expect(items[0]?.id).toBe("scan");
    expect(items[0]?.sourceIds).toEqual(["external", "scan"]);
  });
});

describe("Chapter gaps", () => {  test("reports missing ranges in a mostly complete list", () => {
    const items = Array.from({ length: 10 }, (_, i) => chapter(`id-${i}`, String(i + 1))).filter(
      (item) => !["4", "5", "6", "9"].includes(item.chapter),
    );
    expect(findChapterGaps(items)).toEqual([
      { from: "4", to: "6" },
      { from: "9", to: "9" },
    ]);
  });

  test("does not warn on sparse numbering", () => {
    expect(findChapterGaps([chapter("a", "1"), chapter("b", "50"), chapter("c", "100")])).toEqual(
      [],
    );
  });
});

describe("Multi-language merge", () => {
  test("fills missing chapter numbers with English when Portuguese is absent", () => {
    const items = mergeChapterSources([
      chapter("pt-1", "1", "pt-br"),
      chapter("pt-2", "2", "pt-br"),
      chapter("en-3", "3", "en"),
      chapter("en-4", "4", "en"),
    ]);
    expect(items.map((c) => c.chapter)).toEqual(["1", "2", "3", "4"]);
    expect(items.map((c) => c.language)).toEqual(["pt-br", "pt-br", "en", "en"]);
  });

  test("prefers Portuguese when the same chapter exists in several languages", () => {
    const items = mergeChapterSources([
      chapter("en-1", "1", "en"),
      chapter("pt-1", "1", "pt-br"),
      chapter("es-1", "1", "es"),
    ]);
    expect(items.length).toBe(1);
    expect(items[0]?.language).toBe("pt-br");
    expect(items[0]?.sourceIds).toEqual(["en-1", "pt-1", "es-1"]);
  });

  test("a readable foreign chapter beats an external-only Portuguese one", () => {
    const items = mergeChapterSources([
      chapter("pt-ext", "1", "pt-br", {
        pages: 0,
        externalUrl: "https://mangaplus.shueisha.co.jp/",
      }),
      chapter("en-read", "1", "en", { pages: 18 }),
    ]);
    expect(items.length).toBe(1);
    expect(items[0]?.id).toBe("en-read");
  });
});
