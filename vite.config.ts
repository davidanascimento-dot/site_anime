// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const isCapacitor = process.env["CAPACITOR"] === "true";

export default defineConfig({
  base: isCapacitor ? "./" : "/",
  tanstackStart: {
    // Disable SSR for Capacitor builds - use client-side rendering only
    ssr: !isCapacitor,
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  nitro: isCapacitor ? false : {
    // On Vercel, build the SSR server as a Vercel function using the Build
    // Output API (.vercel/output). Locally (Electron/APK) keep the standalone
    // node-server preset so the EXE/APK bundles keep working.
    preset: process.env["VERCEL"] ? "vercel" : "node-server",
  },
  vite: {
    build: isCapacitor ? {
      // Ensure assets use relative paths for Capacitor file:// protocol
      assetsDir: "assets",
    } : {},
  },
});
