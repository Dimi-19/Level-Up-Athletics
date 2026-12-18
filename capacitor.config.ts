import type { CapacitorConfig } from "@capacitor/cli";

// This config makes the native iOS shell load your live, deployed web app
// (Vercel) inside a WebView, rather than bundling a static copy locally.
// That's the right call for this app specifically, because it relies on
// Next.js server actions (which need a running server) — a fully offline
// static export wouldn't work. Update `server.url` once you have your real
// Vercel domain; until then it points at localhost for local testing with
// the dev server running (`npm run dev`) on the same machine as the
// simulator/device.
const config: CapacitorConfig = {
  appId: "com.levelupathletics.app",
  appName: "Level Up Athletics",
  webDir: "public",
  server: {
    // TODO: replace with your real Vercel URL once deployed, e.g.
    // url: "https://level-up-athletics.vercel.app",
    url: "http://localhost:3000",
    cleartext: true,
  },
};

export default config;
