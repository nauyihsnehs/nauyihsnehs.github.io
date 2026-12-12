export const publicationPageSlugs = ["illumination-explorer", "illumidiff", "stglight"];

export const publicPages = [
  { name: "home", pathname: "/", file: "index.html", marker: "<!-- site -->" },
  { name: "resources", pathname: "/resources/", file: "resources/index.html", marker: "<!-- resources-site -->" },
  ...publicationPageSlugs.map((slug) => ({
    name: slug,
    slug,
    pathname: `/papars/${slug}/`,
    file: `papars/${slug}/index.html`,
    marker: `<!-- paper-site: ${slug} -->`,
  })),
];

const rootHref = (href) =>
  /^(?:[a-z][a-z0-9+.-]*:|\/|#|\?)/i.test(href)
    ? href
    : `/${href.replace(/^\.\//, "")}`;

export const localLinkPathname = (href) => rootHref(href).split(/[?#]/, 1)[0];

const pageForPathname = (pathname) =>
  publicPages.find((page) =>
    pathname === page.pathname ||
    pathname === `/${page.file}` ||
    (page.pathname !== "/" && pathname === page.pathname.slice(0, -1)));

export const findPublicPage = (href) =>
  typeof href === "string" && href ? pageForPathname(localLinkPathname(href)) : undefined;

export const publicationPageSlug = (href) => findPublicPage(href)?.slug || "";

// Keep nested-page links independent of the current document and preserve deep links.
export const publicHref = (href) => {
  const url = rootHref(href);
  if (!url.startsWith("/")) return url;
  const pathname = url.split(/[?#]/, 1)[0];
  const page = pageForPathname(pathname);
  return page ? page.pathname + url.slice(pathname.length) : url;
};
