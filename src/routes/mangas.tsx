import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MangaBrowser } from "@/components/MangaBrowser";
import { BottomNav } from "@/components/BottomNav";
import { AppHeader } from "@/components/AppHeader";
import { AiBubble } from "@/components/AiBubble";

export const Route = createFileRoute("/mangas")({
  validateSearch: (search: Record<string, unknown>): { q?: string | undefined } => ({
    q: typeof search["q"] === "string" && search["q"].trim() ? search["q"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Mangás — Tomato" },
      {
        name: "description",
        content:
          "Explore mangás por classificação, do livre ao adulto, com busca global e ficha completa de cada obra.",
      },
      { property: "og:title", content: "Mangás — Tomato" },
      {
        property: "og:description",
        content: "Catálogo de mangás por classificação com busca global.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MangasPage,
});

function MangasPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();
  const [term, setTerm] = useState(q ?? "");

  useEffect(() => {
    setTerm(q ?? "");
  }, [q]);

  function change(value: string) {
    setTerm(value);
    navigate({
      to: "/mangas",
      search: { q: value.trim() ? value : undefined },
      replace: true,
    });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader
        back={{ to: "/" }}
        search={{
          value: term,
          onChange: change,
          onSubmit: change,
          placeholder: "O que está procurando?",
        }}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-4">
        <MangaBrowser term={term} />
      </main>

      <AiBubble mangaId="" chapterId="" />
      <BottomNav />
    </div>
  );
}
