import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const normalizePath = (id = "") => id.replace(/\\/g, "/");

// La hoja de estilos principal (≈180 KB) deja de bloquear el primer pintado: el hero ya tiene su CSS crítico
// en index.html (#tbo-critical). main.jsx espera a que esta hoja cargue antes de montar React (sin parpadeo).
const asyncMainCss = () => ({
  name: "tbo-async-main-css",
  apply: "build",
  enforce: "post",
  transformIndexHtml: {
    order: "post",
    handler(html) {
      return html.replace(
        /<link rel="stylesheet" crossorigin href="(\/assets\/index-[^"]+\.css)">/,
        (_, href) =>
          `<link rel="preload" as="style" crossorigin href="${href}" id="tbo-main-css" onload="this.onload=null;this.rel='stylesheet';document.documentElement.classList.add('tbo-css');window.__tboCssDone&&window.__tboCssDone()">` +
          `<noscript><link rel="stylesheet" crossorigin href="${href}"></noscript>`
      );
    },
  },
});

export default defineConfig({
  plugins: [react(), asyncMainCss()],

  build: {
    chunkSizeWarningLimit: 700,

    rollupOptions: {
      output: {
        manualChunks(id) {
          const path = normalizePath(id);

          if (!path.includes("/node_modules/")) {
            return undefined;
          }

          if (
            path.includes("/node_modules/react/") ||
            path.includes("/node_modules/react-dom/") ||
            path.includes("/node_modules/scheduler/")
          ) {
            return "react-vendor";
          }

          if (path.includes("/node_modules/@supabase/")) {
            return "supabase-vendor";
          }

          if (
            path.includes("/node_modules/react-phone-number-input/") ||
            path.includes("/node_modules/libphonenumber-js/")
          ) {
            return "phone-input-vendor";
          }

          return undefined;
        }
      }
    }
  }
});
