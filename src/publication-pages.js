export const publicationPageSlugs = ["illumination-explorer", "illumidiff", "stglight"];

export const publicationPaths = (slug) => {
  const project = `/papars/${slug}/`;
  return { project, paper: `${project}paper/` };
};

export const publicPages = [
  { name: "home", pathname: "/", file: "index.html", marker: "<!-- site -->" },
  { name: "resources", pathname: "/resources/", file: "resources/index.html", marker: "<!-- resources-site -->" },
  {
    name: "whupano",
    pathname: "/whupano/",
    file: "whupano/index.html",
    marker: "<!-- whupano-site -->",
    availableDuringMaintenance: true,
  },
  ...publicationPageSlugs.flatMap((slug) =>
    Object.entries(publicationPaths(slug)).map(([kind, pathname]) => ({
      name: `${slug}-${kind}`,
      slug,
      kind,
      pathname,
      file: `${pathname.slice(1)}index.html`,
      marker: `<!-- ${kind}-site: ${slug} -->`,
    }))),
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

// Only project URLs can assign a publication to a route pair.
export const publicationPageSlug = (href) => {
  const page = findPublicPage(href);
  return page?.kind === "project" ? page.slug : "";
};

// Keep nested-page links independent of the current document and preserve deep links.
export const publicHref = (href) => {
  const url = rootHref(href);
  if (!url.startsWith("/")) return url;
  const pathname = url.split(/[?#]/, 1)[0];
  const page = pageForPathname(pathname);
  return page ? page.pathname + url.slice(pathname.length) : url;
};
