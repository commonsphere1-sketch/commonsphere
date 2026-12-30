import react from "@vitejs/plugin-react";
import tailwind from "tailwindcss";
import { defineConfig } from "vite";
import fs from "fs";
import path from "path";

/* The headers the live site is served with (vercel.json), given by `vite preview` too: a build is then tried here under the same
   rules - what it may run, load and connect to - as its readers have. */
const live = JSON.parse(fs.readFileSync(path.resolve(__dirname, "vercel.json"), "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const everywhere = Object.fromEntries(live.headers.filter((h) => h.source === "/(.*)").flatMap((h) => h.headers.map((x) => [x.key, x.value.replace(/; upgrade-insecure-requests/, "")])));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  publicDir: "./static",
  preview: { headers: everywhere },
  /* Root-absolute, not "./": the app uses BrowserRouter, so a page such as
     /dashboard/countries loaded directly (a refresh, a shared link) would
     resolve "./assets/…" to /dashboard/assets/… and come up blank. The map
     data and fonts are already fetched from /geo and /fonts. */
  base: "/",
  css: {
    postcss: {
      plugins: [tailwind()],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
