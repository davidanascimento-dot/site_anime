import { createFileRoute } from "@tanstack/react-router";

const ALLOWED = /^https:\/\/([a-z0-9-]+\.)*(mangadex\.org|mangadex\.network)\//i;

export const Route = createFileRoute("/api/public/img")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const target = new URL(request.url).searchParams.get("url");
        if (!target || !ALLOWED.test(target)) {
          return new Response("Invalid image url", { status: 400 });
        }
        let upstream: Response;
        try {
          upstream = await fetch(target, {
            headers: { Referer: "https://mangadex.org/", Accept: "image/*" },
          });
        } catch {
          return Response.redirect(target, 302);
        }
        if (!upstream.ok || !upstream.body) {
          // Some upstream edges block server-side fetches; let the browser load it directly.
          return Response.redirect(target, 302);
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
