import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ChevronRight,
  LogOut,
  MessageCircle,
  Pencil,
  Settings,
  UserRound,
} from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { AppHeader } from "@/components/AppHeader";
import { useProfile, useSettings } from "@/lib/local-store";

export const Route = createFileRoute("/config")({
  head: () => ({
    meta: [
      { title: "Mais — Tomato" },
      {
        name: "description",
        content:
          "Seu perfil, ajustes de leitura de mangá e de reprodução de animes, tudo salvo neste aparelho.",
      },
      { property: "og:title", content: "Mais — Tomato" },
      {
        property: "og:description",
        content: "Perfil e preferências de leitura de mangá e reprodução de animes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ConfigPage,
});

const LANGS = [{ code: "pt-br", label: "Português" }];

function ConfigPage() {
  const { settings, update } = useSettings();
  const { profile, update: updateProfile, reset } = useProfile();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftEmail, setDraftEmail] = useState(profile.email);

  const initial = profile.name.trim().charAt(0).toUpperCase() || "T";

  function startEditing() {
    setDraftName(profile.name);
    setDraftEmail(profile.email);
    setEditing((value) => !value);
  }

  function saveProfile() {
    updateProfile({
      name: draftName.trim() || "Leitor Tomato",
      email: draftEmail.trim() || "leitor@tomato.app",
    });
    setEditing(false);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-10 pt-5">
        <h1 className="text-3xl font-black tracking-tight">Mais</h1>

        <section className="mt-5 rounded-3xl bg-card p-5 ring-1 ring-white/5">
          <div className="flex items-center gap-4">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-[oklch(0.55_0.18_350)] text-2xl font-black text-primary-foreground ring-2 ring-white/10">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-bold">{profile.name}</p>
              <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
            </div>
            <button
              onClick={reset}
              aria-label="Sair do perfil"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/5 text-muted-foreground transition hover:bg-white/10 hover:text-foreground"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </section>

        <div className="mt-4 overflow-hidden rounded-2xl bg-card ring-1 ring-white/5">
          <MenuRow icon={Pencil} label="Editar perfil" onClick={startEditing} />

          {editing && (
            <div className="border-t border-white/5 px-4 py-4">
              <label className="block text-xs font-semibold text-muted-foreground">Nome</label>
              <input
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
              />
              <label className="mt-3 block text-xs font-semibold text-muted-foreground">
                E-mail
              </label>
              <input
                value={draftEmail}
                onChange={(event) => setDraftEmail(event.target.value)}
                type="email"
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
              />
              <button
                onClick={saveProfile}
                className="mt-4 w-full rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Salvar perfil
              </button>
            </div>
          )}

          <MenuRow
            icon={Settings}
            label="Configurações"
            href="#configuracoes"
          />
          <MenuRow
            icon={MessageCircle}
            label="Entre no nosso Discord!"
            href="https://discord.com"
            external
          />
          <div className="flex items-center justify-between border-t border-white/5 px-4 py-4">
            <span className="text-sm text-muted-foreground">Versão do app</span>
            <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Build 1.6.1
            </span>
          </div>
        </div>

        <section id="configuracoes" className="mt-8 scroll-mt-20 space-y-4">
          <h2 className="text-lg font-bold">Leitura de mangá</h2>

          <Row label="Idioma preferido dos capítulos">
            <select
              value="pt-br"
              disabled
              onChange={(e) => update({ lang: e.target.value })}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm"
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
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm"
            >
              <option value="width">Ajustar à largura</option>
              <option value="full">Tela cheia</option>
            </select>
          </Row>

          <Row label="Espaço entre páginas">
            <Toggle checked={settings.gap} onChange={(v) => update({ gap: v })} />
          </Row>

          <Row label="Prioritar leitura direita para a esquerda">
            <Toggle
              checked={settings.priorityRightToLeft}
              onChange={(v) => update({ priorityRightToLeft: v })}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Permitir rolagem horizontal para leitura de webtoon/manhwa.
            </p>
          </Row>

          <Row label="Formato da leitura">
            <select
              value={settings.readingFormat}
              onChange={(e) => update({ readingFormat: e.target.value as "normal" | "webtoon" })}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
            >
              <option value="normal">Formato normal (scroll vertical)</option>
              <option value="webtoon">Formato Webtoon (rolagem horizontal)</option>
            </select>
          </Row>

          <Row label="Método de troca de página">
            <select
              value={settings.pageTurningMethod}
              onChange={(e) => update({ pageTurningMethod: e.target.value as "touchCorners" | "volumeButtons" | "both" })}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
            >
              <option value="touchCorners">Toque nos cantos</option>
              <option value="volumeButtons">Botões de volume</option>
              <option value="both">Ambas as opções</option>
            </select>
          </Row>
        </section>

        <section className="mt-8 space-y-4">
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
              className="w-24 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm"
            />
          </Row>
        </section>

        <p className="mt-10 text-center text-xs text-muted-foreground">
          As preferências ficam salvas neste aparelho.{" "}
          <Link to="/" className="font-semibold text-primary">
            Voltar ao início
          </Link>
        </p>
      </main>

      <BottomNav />
    </div>
  );
}

function MenuRow({
  icon: Icon,
  label,
  onClick,
  href,
  external,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick?: () => void;
  href?: string;
  external?: boolean;
}) {
  const content = (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/5 text-foreground/80">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="flex-1 text-sm font-medium">{label}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </>
  );

  const className =
    "flex w-full items-center gap-3 border-t border-white/5 px-4 py-3 text-left transition hover:bg-white/5";

  if (href) {
    return (
      <a
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noreferrer" : undefined}
        className={className}
      >
        {content}
      </a>
    );
  }

  return (
    <button onClick={onClick} className={className}>
      {content}
    </button>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3 ring-1 ring-white/5">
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
      className={`h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-primary" : "bg-white/15"}`}
    >
      <span
        className={`block h-5 w-5 rounded-full bg-white shadow transition ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}
