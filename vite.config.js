import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

import { defineConfig } from "vite";

import { adminServerPlugin, loadContent } from "./scripts/admin-server.js";
import { readMarkdownImage, readPublicationMarkdown } from "./scripts/publication-markdown.js";
import { escapeHtml } from "./src/html.js";
import { publicationPageSlug, publicHref, publicPages } from "./src/publication-pages.js";
import {
  renderAppearance,
  renderMaintenancePage,
  renderPublicationPage,
  renderResourcesPage,
  renderSite,
  renderWhupanoPage,
  renderWhupanoRedirect,
} from "./src/render.js";

const MAINTENANCE_MODE = true;
const projectRoot = import.meta.dirname;
const publicRoot = resolve(projectRoot, "public");
const reloadEvent = "academic-homepage:reload";
const paperPages = publicPages.filter((page) => page.slug);
const whupanoPage = publicPages.find((page) => page.name === "whupano");

// Match GitHub Pages' trailing slash for directory entries in dev and preview.
const redirectDirectories = (server) => {
  server.middlewares.use((request, response, next) => {
    const [pathname] = request.url.split("?", 1);
    const page = publicPages.find((item) => item.pathname === `${pathname}/`);
    if (!page) return next();
    const search = request.url.slice(pathname.length);
    response.writeHead(302, { Location: `${page.pathname}${search}` });
    response.end();
  });
};

const watchContent = (server) => {
  server.watcher.add([
    resolve(projectRoot, "src/content.json"),
    resolve(projectRoot, "src/papers"),
  ]);
  server.watcher.on("all", async (event, file) => {
    if (!["add", "change", "unlink"].includes(event)) return;
    const source = relative(projectRoot, file).replaceAll("\\", "/");
    let pages = publicPages;
    if (source !== "src/content.json") {
      if (!/^src\/papers\/[^/]+\.md$/.test(source)) return;
      pages = paperPages;
      try {
        const content = await loadContent();
        const publications = content.sections.find(({ id }) => id === "publications");
        const slugs = publications.items
          .filter(({ bodyMarkdownPath }) => bodyMarkdownPath === source)
          .map(({ titleUrl }) => publicationPageSlug(titleUrl));
        pages = paperPages.filter(({ slug }) => slugs.includes(slug));
      } catch {
        // A partial content edit should still refresh paper previews and surface the error.
      }
    }
    if (pages.length) {
      server.ws.send(reloadEvent, pages.map(({ pathname }) => pathname));
    }
  });
};

const renderReloadListener = (page) => `<script type="module">
  if (import.meta.hot) {
    import.meta.hot.on("${reloadEvent}", (paths) => {
      if (paths.includes(${JSON.stringify(page.pathname)})) window.location.reload();
    });
  }
</script>\n`;

const renderPage = (page, content, buildTime) => {
  if (page === whupanoPage) {
    const manifest = resolve(publicRoot, content.whupanoPage.manifest);
    return renderWhupanoPage(content, JSON.parse(readFileSync(manifest, "utf8")));
  }
  if (page.slug) {
    return renderPublicationPage(content, buildTime, page, {
      readBody: (value) => readPublicationMarkdown(value, projectRoot),
      onImage: (value) => readMarkdownImage(value, publicRoot),
    });
  }
  return page.name === "resources"
    ? renderResourcesPage(content, buildTime)
    : renderSite(content, buildTime);
};

export default defineConfig(({ command }) => {
  const building = command === "build";
  const timestamp = building ? new Date().toISOString() : null;
  return {
    base: "./",
    build: {
      rollupOptions: {
        input: Object.fromEntries(publicPages.map(({ name, file }) => [name, resolve(projectRoot, file)])),
      },
    },
    plugins: [
      {
        name: "render-pages",
        configureServer(server) {
          redirectDirectories(server);
          watchContent(server);
        },
        configurePreviewServer: redirectDirectories,
        transformIndexHtml: {
          order: "pre",
          async handler(html) {
            const page = publicPages.find(({ marker }) => html.includes(marker));
            if (!page) return html;
            if (building && MAINTENANCE_MODE && !page.availableDuringMaintenance) {
              return page.name === "home" ? renderWhupanoRedirect(whupanoPage.pathname) : renderMaintenancePage();
            }

            const content = await loadContent();
            const site = renderPage(page, content, timestamp ?? new Date().toISOString());
            const prefix = "../".repeat(page.file.split("/").length - 1) || "./";
            const mathStyles = site.body.includes('class="katex"')
              ? `<link rel="stylesheet" href="${prefix}src/math.css" />\n`
              : "";

            return html
              .replace(
                /<html[^>]*>/,
                `<html lang="${site.htmlLang}" data-mode="${site.mode}" data-resolved-mode="${site.mode === "dark" ? "dark" : "light"}">`,
              )
              .replaceAll("__TITLE__", () => escapeHtml(site.title))
              .replaceAll("__DESCRIPTION__", () => escapeHtml(site.description))
              .replace("<!-- appearance -->", () => renderAppearance(content.display))
              .replace("<!-- portrait-preload -->", () =>
                `<link rel="preload" href="${escapeHtml(publicHref(content.profile.portrait.sources[0]))}" as="image" fetchpriority="high" />`,
              )
              .replace(page.marker, () => site.body)
              .replace("</head>", () => `${mathStyles}</head>`)
              .replace("</body>", () => `${building ? "" : renderReloadListener(page)}</body>`);
          },
        },
      },
      adminServerPlugin(),
    ],
  };
});
