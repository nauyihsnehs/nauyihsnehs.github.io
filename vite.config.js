import { resolve } from "node:path";

import { defineConfig } from "vite";

import { adminServerPlugin, loadContent } from "./scripts/admin-server.js";
import {
  renderAppearance,
  renderMaintenancePage,
  renderPublicationPage,
  renderResourcesPage,
  renderSite,
} from "./src/render.js";

const MAINTENANCE_MODE = false;

const escape = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");

const paperPages = {
  illuminationExplorer: resolve(
    import.meta.dirname,
    "papars/illumination-explorer/index.html",
  ),
  illumidiff: resolve(import.meta.dirname, "papars/illumidiff/index.html"),
  stglight: resolve(import.meta.dirname, "papars/stglight/index.html"),
};

export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, "index.html"),
        resources: resolve(import.meta.dirname, "resources/index.html"),
        ...paperPages,
      },
    },
  },
  plugins: [
    {
      name: "render-pages",
      async transformIndexHtml(html) {
        const resources = html.includes("<!-- resources-site -->");
        const home = html.includes("<!-- site -->");
        const paper = html.match(/<!-- paper-site: ([a-z0-9-]+) -->/);
        if (!home && !resources && !paper) return html;
        if (MAINTENANCE_MODE) return renderMaintenancePage();

        const content = await loadContent();
        const buildTime = new Date().toISOString();
        const marker = resources
          ? "<!-- resources-site -->"
          : paper
            ? paper[0]
            : "<!-- site -->";
        const site = resources
          ? renderResourcesPage(content, buildTime)
          : paper
            ? renderPublicationPage(content, buildTime, paper[1])
            : renderSite(content, buildTime);

        return html
          .replace(
            /<html[^>]*>/,
            `<html lang="${site.htmlLang}" data-theme="${site.theme}" data-mode="${site.mode}" data-resolved-mode="${site.mode === "dark" ? "dark" : "light"}">`,
          )
          .replaceAll("__TITLE__", () => escape(site.title))
          .replaceAll("__DESCRIPTION__", () => escape(site.description))
          .replace("<!-- appearance -->", () => renderAppearance(content.display))
          .replace("<!-- portrait-preload -->", () =>
            `<link rel="preload" href="./${escape(content.profile.portrait.sources[0])}" as="image" fetchpriority="high" />`,
          )
          .replace(marker, () => site.body);
      },
    },
    adminServerPlugin(),
  ],
});
