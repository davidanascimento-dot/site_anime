import { createFileRoute, Link } from "@tanstack/react-router";
import { BottomNav } from "@/components/BottomNav";
import { useSettings } from "@/lib/local-store";

export const Route = createFileRoute("/config")({
  head: () => ({
    meta: [
      { title: "Configurações de leitura e vídeo — MangaHub" },
      {
        name: "description",
        content:
          "Ajuste idioma dos capítulos, modo de leitura, avanço automático de episódios e o tempo de pular abertura.",
      },
      { property: "og:title", content: "Configurações — MangaHub" },
      {
        property: "og:description",
        content: "Preferências de leitura de mangá e de reprodução de animes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ConfigPage,
});

const LANGS = [
  { code: "pt-br", label: "Português" },
];

function ConfigPage() {
  const { settings, update } = useSettings();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/60 px-4 py-3">
        <div className="mx-auto max-w-3xl">
          <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
            ← Início
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-3xl font-black">Configurações</h1>

        <section className="mt-8 space-y-4">
          <h2 className="text-lg font-bold">Leitura de mangá</h2>

          <Row label="Idioma preferido dos capítulos">
            <select
              value="pt-br"
              disabled
              onChange={(e) => update({ lang: e.target.value })}
              className="rounded-md border border-input bg-secondary px-3 py-2 text-sm"
            >
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </Row>

          <Row label="Tamanho das páginas">
            <select
              value={settings.fit}
              onChange={(e) => update({ fit: e.target.value as "width" | "full" })}
              className="rounded-md border border-input bg-secondary px-3 py-2 text-sm"
            >
              <option value="width">Ajustar à largura</option>
              <option value="full">Tela cheia</option>
            </select>
          </Row>

          <Row label="Espaço entre páginas">
            <Toggle checked={settings.gap} onChange={(v) => update({ gap: v })} />
          </Row>
        </section>

        <section className="mt-10 space-y-4">
          <h2 className="text-lg font-bold">Animes</h2>

          <Row label="Ir para o próximo episódio automaticamente">
            <Toggle
              checked={settings.autoNextEpisode}
              onChange={(v) => update({ autoNextEpisode: v })}
            />
          </Row>

          <Row label="Segundos pulados ao tocar em “Pular abertura”">
            <input
              type="number"
              min={10}
              max={180}
              value={settings.skipIntroSeconds}
              onChange={(e) => update({ skipIntroSeconds: Number(e.target.value) })}
              className="w-24 rounded-md border border-input bg-secondary px-3 py-2 text-sm"
            />
          </Row>
        </section>

        <p className="mt-10 text-xs text-muted-foreground">
          As preferências ficam salvas neste aparelho.
        </p>
      </main>

      <BottomNav />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-card px-4 py-3">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-primary" : "bg-muted"}`}
    >
      <span
        className={`block h-5 w-5 rounded-full bg-background transition ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}
