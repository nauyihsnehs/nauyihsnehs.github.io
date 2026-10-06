import { relative, resolve } from "node:path";

import { defineConfig } from "vite";

import { adminServerPlugin, loadContent } from "./scripts/admin-server.js";
import { loadPublicationBodies, readMarkdownImage } from "./scripts/publication-markdown.js";
import { publicationPageSlugs } from "./src/publication-pages.js";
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

const paperPages = Object.fromEntries(publicationPageSlugs.map((slug) => [
  slug,
  resolve(import.meta.dirname, `papars/${slug}/index.html`),
]));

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
      configureServer(server) {
        server.watcher.add(resolve(import.meta.dirname, "src/papers"));
        server.watcher.on("all", (event, file) => {
          const source = relative(import.meta.dirname, file).replaceAll("\\", "/");
          if (["add", "change", "unlink"].includes(event) &&
              source.startsWith("src/papers/") && source.endsWith(".md")) {
            server.ws.send({ type: "full-reload" });
          }
        });
      },
      transformIndexHtml: {
        order: "pre",
        async handler(html) {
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
          const publicationBodies = paper
            ? loadPublicationBodies(content, import.meta.dirname)
            : new Map();
          const site = resources
            ? renderResourcesPage(content, buildTime)
            : paper
              ? renderPublicationPage(content, buildTime, paper[1], publicationBodies, {
                onImage: (value) => readMarkdownImage(value, resolve(import.meta.dirname, "public")),
              })
              : renderSite(content, buildTime);
          const prefix = paper ? "../../" : resources ? "../" : "./";
          const mathStyles = site.body.includes('class="katex"')
            ? `<link rel="stylesheet" href="${prefix}src/math.css" />\n`
            : "";

          return html
            .replace(
              /<html[^>]*>/,
              `<html lang="${site.htmlLang}" data-mode="${site.mode}" data-resolved-mode="${site.mode === "dark" ? "dark" : "light"}">`,
            )
            .replaceAll("__TITLE__", () => escape(site.title))
            .replaceAll("__DESCRIPTION__", () => escape(site.description))
            .replace("<!-- appearance -->", () => renderAppearance(content.display))
            .replace("<!-- portrait-preload -->", () =>
              `<link rel="preload" href="./${escape(content.profile.portrait.sources[0])}" as="image" fetchpriority="high" />`,
            )
            .replace(marker, () => site.body)
            .replace("</head>", () => `${mathStyles}</head>`);
        },
      },
    },
    adminServerPlugin(),
  ],
});
