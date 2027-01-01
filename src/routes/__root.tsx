import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AiBubble } from "@/components/AiBubble";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Tomato — Mangás" },
      { name: "description", content: "Catálogo de mangás, favoritos e leitura em português." },
      { property: "og:title", content: "Tomato — Mangás" },
      { property: "og:description", content: "Descubra obras, capítulos e leitura de mangás em português." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // Capas da AniList vêm direto do CDN; abrir a conexão antes economiza
      // uma ida e volta de TLS nas listas de animes.
      { rel: "preconnect", href: "https://s4.anilist.co", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://s4.anilist.co" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Outfit:wght@600;800;900&family=Figtree:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", href: "/logo_reverse.jpeg", type: "image/jpeg" },
      { rel: "apple-touch-icon", href: "/logo_reverse.jpeg" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const location = useRouterState({ select: (s) => s.location });
  const pathname = location.pathname;
  const readMatch = /^\/read\/([^/]+)/.exec(pathname);
  const chapterId = readMatch?.[1] ? decodeURIComponent(readMatch[1]) : "";
  const searchRecord = location.search as Record<string, unknown> | undefined;
  const mangaId = typeof searchRecord?.["m"] === "string" ? searchRecord["m"] : "";

  // Recuperação de deploy: se o HTML em cache apontar para um chunk antigo
  // que já não existe mais (404), recarregamos uma única vez para pegar o
  // HTML novo em vez de mostrar "This page didn't load".
  useEffect(() => {
    const KEY = "chunk-reload-at";
    function reloadOnce() {
      try {
        const last = Number(window.sessionStorage.getItem(KEY) ?? "0");
        if (Date.now() - last < 20_000) return;
        window.sessionStorage.setItem(KEY, String(Date.now()));
      } catch {
        // sessionStorage indisponível: segue com o reload mesmo assim.
      }
      window.location.reload();
    }
    function isChunkError(value: unknown): boolean {
      const message = value instanceof Error ? value.message : String(value ?? "");
      return /dynamically imported module|importing a module script failed|preload|chunk/i.test(
        message,
      );
    }
    function onPreloadError(event: Event) {
      event.preventDefault();
      reloadOnce();
    }
    function onError(event: ErrorEvent) {
      if (isChunkError(event.error ?? event.message)) reloadOnce();
    }
    function onUnhandledRejection(event: PromiseRejectionEvent) {
      if (isChunkError(event.reason)) reloadOnce();
    }

    window.addEventListener("vite:preloadError", onPreloadError);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("vite:preloadError", onPreloadError);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      {/* Bolha flutuante do Tomate IA — presente em todas as páginas do site. */}
      <AiBubble mangaId={mangaId} chapterId={chapterId} />
    </QueryClientProvider>
  );
}
