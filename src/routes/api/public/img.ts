import { createFileRoute } from "@tanstack/react-router";

/**
 * Proxy de imagens das fontes usadas pelo app. Cada CDN exige (ou se comporta
 * melhor com) um Referer específico; sem isso o Mangapill devolve 403.
 */
const ALLOWED_HOSTS = [
  /(^|\.)mangadex\.org$/i,
  /(^|\.)mangadex\.network$/i,
  /(^|\.)comick\.pictures$/i,
  /(^|\.)comick\.io$/i,
  /(^|\.)readdetectiveconan\.com$/i,
  /(^|\.)mangapill\.com$/i,
];

function refererFor(hostname: string): string {
  if (/comick/i.test(hostname)) return "https://comick.io/";
  if (/mangapill|readdetectiveconan/i.test(hostname)) return "https://mangapill.com/";
  return "https://mangadex.org/";
}

function isAllowed(target: URL): boolean {
  return (
    target.protocol === "https:" &&
    ALLOWED_HOSTS.some((pattern) => pattern.test(target.hostname))
  );
}

export const Route = createFileRoute("/api/public/img")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const raw = new URL(request.url).searchParams.get("url");
        if (!raw) return new Response("Invalid image url", { status: 400 });

        let target: URL;
        try {
          target = new URL(raw);
        } catch {
          return new Response("Invalid image url", { status: 400 });
        }
        if (!isAllowed(target)) {
          return new Response("Invalid image url", { status: 400 });
        }

        let upstream: Response;
        try {
          upstream = await fetch(target, {
            headers: { Referer: refererFor(target.hostname), Accept: "image/*" },
          });
        } catch {
          return Response.redirect(target.toString(), 302);
        }
        if (!upstream.ok || !upstream.body) {
          // Alguns CDNs bloqueiam fetch server-side; deixa o navegador carregar direto.
          return Response.redirect(target.toString(), 302);
        }
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "content-type": upstream.headers.get("content-type") ?? "image/jpeg",
            "cache-control": "public, max-age=86400, immutable",
          },
        });
      },
    },
  },
});
