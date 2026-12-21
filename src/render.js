import { applyAppearance } from "./appearance.js";
import { escapeHtml, hrefAttributes } from "./html.js";
import { renderMarkdown } from "./markdown.js";
import { projectTitle, renderCitation, renderGallery, titleText } from "./project-gallery.js";
import { publicationPageSlug, publicationPaths, publicHref } from "./publication-pages.js";
import { renderWhupano } from "./whupano-page.js";

const publicationYear = (item) =>
  `${escapeHtml(item.venueShort)} ${escapeHtml(item.year)}`;

const formatBuildTime = (value) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(value));

const icons = {
  arrow: '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M6 3h7v7"/></svg>',
  forward: '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M2.5 8h11M9.5 4l4 4-4 4"/></svg>',
  document: '<svg class="document-icon" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 1.5h6l4 4v9H3Z M9 1.5v4h4 M5.5 8h5 M5.5 11h4"/></svg>',
  back: '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M13.5 8h-11M6.5 4l-4 4 4 4"/></svg>',
  up: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6.5 14.5 5.5-5.5 5.5 5.5"/></svg>',
  contents: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/></svg>',
  contact: '<svg class="section-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M3.5 5.5h17v13h-17Z"/><path d="m4 6 8 7 8-7"/></svg>',
  research: '<svg class="section-icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.2"/><path d="M4.2 8.2c1.8-3.1 4.3-4.6 6-3.6 1.8 1 2.1 4.1.3 7.2s-4.3 4.6-6 3.6c-1.8-1-2.1-4.1-.3-7.2Z"/><path d="M13.5 5c3.6 0 6.1 1.6 6.1 3.7s-2.5 3.7-6.1 3.7-6.1-1.6-6.1-3.7S9.9 5 13.5 5Z" transform="rotate(60 12 12)"/></svg>',
  publications: '<svg class="section-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 3.5h10v14H7Z"/><path d="M4 6.5v14h10M9.5 7.5h5M9.5 10.5h5M9.5 13.5h3.5"/></svg>',
  education: '<svg class="section-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m3 9 9-4 9 4-9 4Z"/><path d="M6.5 11.2v4.3c2.9 2.1 8.1 2.1 11 0v-4.3M21 9v5"/></svg>',
  projects: '<svg class="section-icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 12h4c3 0 3-6 6-6M11 12c3 0 3 6 6 6"/></svg>',
  resources: '<svg class="section-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M8.5 15.5 6 18a3.5 3.5 0 0 1-5-5l3-3a3.5 3.5 0 0 1 5 0" transform="translate(3 -2)"/><path d="m15.5 8.5 2.5-2.5a3.5 3.5 0 0 1 5 5l-3 3a3.5 3.5 0 0 1-5 0" transform="translate(-3 2)"/><path d="m8.5 15.5 7-7"/></svg>',
};

const linkIconPaths = {
  project: "icons/homepage.svg",
  homepage: "icons/homepage.svg",
  code: "icons/github.svg",
  demo: "icons/huggingface.svg",
};

const linkIconPath = (id, venue = "") => {
  if (id !== "paper") return Object.hasOwn(linkIconPaths, id) ? linkIconPaths[id] : "";
  const publisher = String(venue).toLowerCase();
  return publisher.includes("acm")
    ? "icons/acm.svg"
    : publisher.includes("ieee")
      ? "icons/ieee.svg"
      : "";
};

// Inline mask-image URLs resolve against the page, including after Vite rebases them.
const maskIcon = (className, path) =>
  `<span class="${className}" aria-hidden="true" style="mask-image:url('/${escapeHtml(path.replaceAll("'", "%27"))}')"></span>`;

const linkIcon = (id, venue = "") => {
  const path = linkIconPath(id, venue);
  return path ? maskIcon("link-icon", path) : "";
};

const linkLabel = (item, venue = "") =>
  `${linkIcon(item.id, venue)}${escapeHtml(item.label)}`;

const modeIcons = {
  auto: '<svg data-mode-icon="auto" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5"/><path class="mode-icon-fill" d="M12 4.5a7.5 7.5 0 0 1 0 15Z"/></svg>',
  light: '<svg data-mode-icon="light" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></svg>',
  dark: '<svg data-mode-icon="dark" aria-hidden="true" viewBox="0 0 24 24"><path d="M19.5 15.3A8 8 0 0 1 8.7 4.5a8 8 0 1 0 10.8 10.8Z"/></svg>',
};

const enabled = (items) => items.filter((item) => item.enabled);
const text = (value, tag = "span", attributes = "") =>
  `<${tag}${attributes}>${escapeHtml(value)}</${tag}>`;
const richText = (value, className = "") =>
  `<p class="rich-text${className ? ` ${className}` : ""}">${renderMarkdown(value, { inline: true })}</p>`;
const attribute = (value, name) => `${name}="${escapeHtml(value)}"`;
const linkedText = (label, href) =>
  href ? `<a ${hrefAttributes(href)}>${escapeHtml(label)}</a>` : text(label);

const readerAction = Symbol("paper (html)");

const renderActions = (items, className, label, emptyLabel, venue = "") => {
  if (!items.length) return "";
  const actions = items.map((item) => {
    if (item.id === readerAction) {
      return `<a data-full-paper ${hrefAttributes(item.href)}>${icons.document}paper (html)${icons.forward}</a>`;
    }
    return item.href
      ? `<a ${hrefAttributes(item.href)}>${linkLabel(item, venue)}${icons.arrow}</a>`
      : `<span title="${escapeHtml(emptyLabel)}">${linkLabel(item, venue)}<span aria-hidden="true">＋</span></span>`;
  });
  return `<div class="action-links ${className}" role="group" aria-label="${escapeHtml(label)}">${actions.join("")}</div>`;
};

const renderAuthors = (authors, directory, note, className) => {
  const names = authors.map(({ authorId, coFirst }, index) => {
    const { name, href } = directory.get(authorId);
    const marker = coFirst
      ? `<sup class="author-marker" aria-hidden="true">*</sup><span class="visually-hidden"> (${escapeHtml(note)})</span>`
      : "";
    const comma = index < authors.length - 1 ? "," : "";
    return `<span class="author-name">${linkedText(name, href)}${marker}${comma}</span>`;
  });
  const footnote = authors.some(({ coFirst }) => coFirst)
    ? `<p class="publication-author-note"><span aria-hidden="true">*</span> ${text(note)}</p>`
    : "";
  return `<p class="authors ${className}">${names.join(" ")}</p>${footnote}`;
};

const renderModeToggle = ({ display, ui }) => {
  const labels = Object.fromEntries(display.modes.map((mode) => [mode, `${ui.mode}: ${ui[mode]}`]));
  return `<button class="floating-button mode-toggle" type="button" data-mode-toggle disabled
    data-modes="${escapeHtml(JSON.stringify(display.modes))}" data-mode-labels="${escapeHtml(JSON.stringify(labels))}"
    aria-label="${escapeHtml(labels[display.defaultMode])}">${display.modes.map((mode) => modeIcons[mode]).join("")}</button>`;
};

const pageOutput = (content, { title, description }, body) => ({
  body: `<a class="skip-link" id="skip-link" href="#main">${escapeHtml(content.ui.skip)}</a>${body}`,
  title,
  description,
  htmlLang: "en",
  mode: content.display.defaultMode,
});

const createPage = (content, buildTime, metadata) => {
  const { ui, profile } = content;
  const directory = new Map(content.authors.map((author) => [author.id, author]));
  const authors = (items, className) => renderAuthors(items, directory, ui.coFirst, className);
  const links = (items, className, label, venue) => renderActions(items, className, label, ui.replaceLink, venue);

  const render = (main, className = "", floatingControls = "") => {
    const body = `
      <div class="floating-tools">
        <a class="floating-button back-to-top" data-back-to-top data-visible="false" href="#main"
          aria-label="${escapeHtml(ui.backToTop)}" title="${escapeHtml(ui.backToTop)}">${icons.up}</a>
        ${floatingControls}
        ${renderModeToggle(content)}
      </div>
      <main id="main" tabindex="-1" class="page-shell${className ? ` ${className}` : ""}">
        ${main}
        <footer>
          <span>© ${new Date(buildTime).getUTCFullYear()} ${text(profile.name)}</span>
          <span>${text(ui.lastUpdated)} <time datetime="${escapeHtml(buildTime)}">${escapeHtml(formatBuildTime(buildTime))}</time></span>
        </footer>
      </main>`;
    return pageOutput(content, metadata, body);
  };
  return { authors, links, render, directory };
};

export const renderAppearance = (display) => {
  const choices = JSON.stringify(display).replaceAll("<", "\\u003c");
  return `<script>
    (() => {
      const display = ${choices};
      let mode = display.defaultMode;
      try {
        const storedMode = localStorage.getItem("academic-color-mode");
        if (display.modes.includes(storedMode)) mode = storedMode;
      } catch {}
      (${applyAppearance.toString()})(mode);
    })();
  </script>`;
};

const renderContact = (section, ui) => {
  const contactIcon = (icon) => maskIcon("contact-icon", icon);
  const email = (item) => {
    const label = ui[`${item.type}Email`];
    return `<a class="profile-email-link" href="mailto:${escapeHtml(item.address)}" title="${escapeHtml(label)}"
      aria-label="${escapeHtml(`${label}: ${item.address}`)}">${contactIcon(item.icon)}${text(item.address)}</a>`;
  };
  const externalIcon = ({ label, href, icon }) => href
    ? `<a class="profile-icon-link" ${hrefAttributes(href)} aria-label="${escapeHtml(label)}"
        title="${escapeHtml(label)}">${contactIcon(icon)}</a>`
    : `<span class="profile-icon-link profile-icon-link--empty" role="img" aria-label="${escapeHtml(label)}"
        title="${escapeHtml(label)}: ${escapeHtml(ui.replaceLink)}">${contactIcon(icon)}</span>`;

  const socialIcon = (item) => {
    if (!item.qr) return externalIcon(item);
    const id = `contact-popover-${item.id}`;
    const label = escapeHtml(item.label);
    const account = escapeHtml(item.account);
    const source = escapeHtml(publicHref(item.qr));
    return `<span class="contact-icon-anchor" data-contact-anchor="${item.platform}">
      <button class="profile-icon-link" type="button" data-qr-contact="${item.platform}" disabled
        aria-label="${label}" title="${label}" aria-haspopup="dialog" aria-expanded="false">${contactIcon(item.icon)}</button>
      <noscript><a class="contact-fallback" href="${source}">${label} · ${account}</a></noscript>
      <template>
        <div class="profile-contact-popover" id="${id}" role="dialog" aria-labelledby="${id}-title">
          <button class="contact-popover-close" type="button" data-contact-close
            aria-label="${escapeHtml(ui.closeContact)}" title="${escapeHtml(ui.closeContact)}">×</button>
          <strong id="${id}-title">${label}</strong>
          <img src="${source}" alt="${escapeHtml(item.qrAlt)}" width="160" height="160" loading="lazy" decoding="async"/>
          <span class="contact-account">${account}</span>
        </div>
      </template>
    </span>`;
  };

  return `<div class="contact-panel" data-contact-area>
    <div class="profile-email-row" role="group" aria-label="${escapeHtml(ui.emails)}">
      ${enabled(section.emails).map(email).join("")}
    </div>
    <div class="profile-icon-row" role="group" aria-label="${escapeHtml(ui.personalLinks)}">
      ${enabled(section.academicLinks).map(externalIcon).join("")}${enabled(section.socialLinks).map(socialIcon).join("")}
    </div>
  </div>`;
};

const renderTeaser = (item, label) => {
  const poster = `<img class="media-primary" src="${escapeHtml(publicHref(item.poster))}" alt="${escapeHtml(item.alt)}" loading="lazy" decoding="async"/>`;
  if (!item.motion?.src) return `<div class="teaser-media">${poster}</div>`;
  const src = escapeHtml(publicHref(item.motion.src));
  const motion = item.motion.type === "video"
    ? `<video class="media-alternate" data-motion-video data-src="${src}" muted loop playsinline preload="none" aria-hidden="true"></video>`
    : `<img class="media-alternate" data-motion-image data-src="${src}" alt="" aria-hidden="true"/>`;
  return `<button type="button" class="teaser-media swap-media" data-swap-media disabled
    aria-label="${escapeHtml(label)}" aria-pressed="false">${poster}${motion}</button>`;
};

const renderResearch = (item) => {
  const descriptionId = `research-description-${item.id}`;
  return `<article class="research-card" data-research-card="${item.id}" tabindex="0" aria-describedby="${descriptionId}">
    <div class="research-copy">
      ${text(item.title, "h3")}
      <ul class="research-keywords" aria-label="${escapeHtml(item.title)}">
        ${item.keywords.map((word) => text(word, "li")).join("")}
      </ul>
    </div>
    <img class="research-visual" src="${escapeHtml(publicHref(item.image.src))}" alt="${escapeHtml(item.image.alt)}" loading="lazy" decoding="async"/>
    <p class="research-description" id="${descriptionId}">
      <span class="rich-text">${renderMarkdown(item.description, { inline: true })}</span>
    </p>
  </article>`;
};

const monthFormatter = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const educationDate = (value) => {
  if (value === "TBD") return '<span class="education-date">TBD</span>';
  const [year, month] = value.split("-");
  const label = `${monthFormatter.format(new Date(`2000-${month}-01T00:00:00Z`))} ${year}`;
  return /^\d{4}$/.test(year)
    ? `<time class="education-date" datetime="${value}">${label}</time>`
    : text(label, "span", ' class="education-date"');
};

const renderEducation = (item) => {
  const logo = `<img src="${escapeHtml(publicHref(item.logo))}" width="44" height="44" alt="${escapeHtml(item.logoAlt)}" loading="lazy" decoding="async"/>`;
  const school = item.institutionUrl
    ? `<a class="education-logo" ${hrefAttributes(item.institutionUrl)}>${logo}</a>`
    : `<span class="education-logo">${logo}</span>`;
  const highlights = item.highlights?.length
    ? `<ul class="education-highlights">${item.highlights.map(({ text, href }) => `<li>${linkedText(text, href)}</li>`).join("")}</ul>`
    : "";
  return `<article class="education-item">
    <div class="education-dates">${educationDate(item.endDate)}${educationDate(item.startDate)}</div>
    <div class="education-copy${highlights ? "" : " education-copy--compact"}">
      ${school}
      <div class="education-text">
        ${text(item.institution, "h3")}
        ${text(item.degree, "p")}
        ${text(item.detail, "p", ' class="secondary"')}
      </div>
      ${highlights}
    </div>
  </article>`;
};

const renderProfile = ({ profile, ui }) => {
  const sources = profile.portrait.sources.map(publicHref);
  return `<header class="profile-header">
    <button type="button" class="swap-media portrait-media" data-portrait-carousel data-portrait-index="0"
      data-portrait-sources="${escapeHtml(JSON.stringify(sources))}" aria-label="${escapeHtml(ui.cyclePortrait)}" disabled>
      <img class="media-primary" data-portrait-image src="${escapeHtml(sources[0])}" alt="${escapeHtml(profile.portrait.alt)}"
        width="480" height="640" decoding="async" fetchpriority="high"/>
    </button>
    <div class="profile-copy">
      ${text(profile.name, "h1")}
      ${text(profile.role, "p", ' class="profile-role"')}
      ${richText(profile.introduction, "profile-introduction")}
    </div>
  </header>`;
};

export const renderSite = (content, buildTime) => {
  const { authors, links, render } = createPage(content, buildTime, content.site);
  const { ui } = content;
  const list = (section, className, renderItem) =>
    `<div class="${className}">${enabled(section.items).map(renderItem).join("")}</div>`;
  const publication = (item) => `<article class="publication-item">
    ${renderTeaser(item.teaser, ui.showMotion)}
    <div class="publication-copy">
      <p class="publication-meta">${publicationYear(item)} · ${text(item.venue)}</p>
      <h3>${linkedText(item.title, item.titleUrl)}</h3>
      ${authors(item.authors, "publication-authors")}
      ${links(item.links, "publication-links", ui.publicationLinks, item.venue)}
    </div>
  </article>`;
  const project = (item) => `<article class="project-item">
    ${renderTeaser(item.teaser, ui.showProjectMotion)}
    <div class="project-copy">
      <h3>${linkedText(item.title, item.titleUrl)}</h3>
      ${richText(item.description, "project-description")}
      ${links(item.links, "project-links", ui.projectLinks)}
    </div>
  </article>`;
  const sectionRenderers = {
    contact: (section) => renderContact(section, ui),
    research: (section) => list(section, "research-grid", renderResearch),
    publications: (section) => list(section, "publication-list", publication),
    education: (section) => list(section, "education-timeline", renderEducation),
    projects: (section) => list(section, "project-list", project),
    resources: (section) => `<div class="resource-grid" role="group" aria-label="${escapeHtml(ui.resourceLinks)}">
      ${enabled(section.items).map((item) =>
        `<a class="resource-card" href="./resources/#${item.id}">${text(item.title)}${icons.forward}</a>`,
      ).join("")}
    </div>`,
  };
  const renderSection = (section) => `
    <section class="content-section ${section.id}-section" aria-labelledby="${section.id}-title">
      <div class="section-heading">
        <button class="section-toggle" type="button" disabled aria-expanded="true"
          aria-labelledby="${section.id}-title" aria-controls="${section.id}-content">
          ${icons[section.id]}
        </button>
        ${text(section.title, "h2", ` id="${section.id}-title"`)}
      </div>
      <div class="section-body" id="${section.id}-content">${sectionRenderers[section.id](section)}</div>
    </section>`;

  const sections = enabled(content.sections);
  const profile = renderProfile(content);
  const overview = sections[0]?.id === "contact"
    ? `<div class="profile-overview">${profile}${renderSection(sections.shift())}</div>`
    : profile;
  return render(overview + sections.map(renderSection).join(""));
};

const renderContents = (headings) => {
  const contents = headings.filter(({ level }) => level === 2 || level === 3);
  if (!contents.length) return "";
  const entries = contents.map(({ id, title, level }) =>
    `<li${level === 3 ? ' class="paper-contents-subsection"' : ""}><a href="#${id}">${text(title)}</a></li>`,
  );
  return `<details class="paper-contents-toggle" data-paper-contents>
    <summary class="floating-button" aria-label="Contents" aria-controls="paper-contents">${icons.contents}</summary>
    <nav id="paper-contents" class="paper-contents" aria-label="Contents">
      <p>Contents</p>
      <ul>${entries.join("")}</ul>
    </nav>
  </details>`;
};

const renderProject = ({ item, ui, paths, pageLinks, body, onImage, authors, links, render, directory }) => {
  if (body.trim()) {
    const index = pageLinks.findIndex(({ id }) => id === "paper");
    pageLinks.splice(index + 1, 0, { id: readerAction, href: paths.paper });
  }
  const main = `
    <header class="gallery-header">
      <a class="home-link" href="../../">${icons.back}${text(ui.home)}</a>
      <p class="gallery-meta">${publicationYear(item)} · ${text(item.venue)}</p>
      <h1 id="paper-title">${projectTitle(item.title)}</h1>
      ${authors(item.authors, "gallery-authors")}
      ${links(pageLinks, "gallery-links", ui.publicationLinks, item.venue)}
    </header>
    ${renderGallery(item.projectPage, body, onImage, paths.paper, ui.projectPageIntro)}
    ${renderCitation(item, directory)}`;
  return render(main, "gallery-shell");
};

const renderPaper = ({ item, ui, paths, pageLinks, body, onImage, authors, links, render }) => {
  const headings = [];
  const bodyHtml = body.trim() ? renderMarkdown(body, { onImage, headings }) : "";
  const main = `
    <header class="paper-page-header">
      <a class="home-link paper-page-back" href="${paths.project}">${icons.back}Project</a>
      <div class="paper-page-heading">
        <p class="paper-page-meta">${publicationYear(item)} · ${text(item.venue)}</p>
        <h1 id="paper-title">${titleText(item.title)}</h1>
        ${authors(item.authors, "paper-page-authors")}
        ${links(pageLinks, "paper-page-links", ui.publicationLinks, item.venue)}
      </div>
    </header>
    <section class="paper-page-body" aria-labelledby="paper-title">
      ${bodyHtml ? `<div class="paper-prose">${bodyHtml}</div>` : text(ui.projectPageIntro, "p", ' class="paper-page-intro"')}
    </section>`;
  return render(main, "paper-page-shell", renderContents(headings));
};

export const renderPublicationPage = (content, buildTime, { slug, kind }, { readBody, onImage }) => {
  const publications = content.sections.find(({ id }) => id === "publications");
  const item = publications.items.find(({ titleUrl }) => publicationPageSlug(titleUrl) === slug);
  if (!item) throw new Error(`Unknown publication project page: ${slug}`);

  const paths = publicationPaths(slug);
  const isPaper = kind === "paper";
  const page = createPage(content, buildTime, {
    title: `${item.title} — ${isPaper ? "Full paper" : content.profile.name}`,
    description: isPaper
      ? `Full text of ${item.title}. ${item.venue}, ${item.year}.`
      : item.projectPage?.overview || `${item.year} ${item.venue} publication by ${content.profile.name}.`,
  });
  const pageLinks = item.links.filter(({ href }) => {
    const url = publicHref(href);
    return url !== paths.project && url !== paths.paper;
  });
  const body = readBody(item.bodyMarkdownPath);
  const render = isPaper ? renderPaper : renderProject;
  try {
    return render({ ...page, item, ui: content.ui, paths, pageLinks, body, onImage });
  } catch (error) {
    throw new Error(`${item.bodyMarkdownPath}: ${error.params?.message || error.message}`, { cause: error });
  }
};

export const renderWhupanoPage = (content, scenes) => {
  const page = content.whupanoPage;
  const metadata = { title: `${page.title} — ${page.subtitle}`, description: page.description };
  return pageOutput(content, metadata, renderWhupano(page, scenes));
};

export const renderResourcesPage = (content, buildTime) => {
  const metadata = {
    title: content.resourcePage.metaTitle,
    description: content.resourcePage.description,
  };
  const { render } = createPage(content, buildTime, metadata);
  const views = enabled(content.resourcePage.views);
  const entry = (item) => {
    const link = item.href
      ? `<a class="resource-entry-link" ${hrefAttributes(item.href)} ${attribute(`${content.ui.openResource}: ${item.title}`, "aria-label")}>${text(content.ui.openResource)}${icons.arrow}</a>`
      : `<span class="resource-entry-link resource-entry-link--empty" title="${escapeHtml(content.ui.replaceLink)}">${text(content.ui.resourcePlaceholder)}<span aria-hidden="true">＋</span></span>`;
    return `<article class="resource-entry${item.href ? "" : " resource-entry--placeholder"}">${text(item.title, "h3")}${richText(item.description)}${link}</article>`;
  };
  const navigation = `
    <nav class="resource-category-nav" ${attribute(content.ui.resourceCategories, "aria-label")}>
      ${views.map((view) => `<a href="#${view.id}" data-resource-view-link="${view.id}">${text(view.title)}</a>`).join("")}
    </nav>`;
  const panels = views
    .map((view) => `
      <section class="resource-view" id="${view.id}" data-resource-view="${view.id}" aria-labelledby="resource-title:${view.id}">
        <div class="resource-view-heading">
          ${text(view.title, "h2", ` id="resource-title:${view.id}"`)}
          ${richText(view.description)}
        </div>
        <div class="resource-entry-grid" role="list" ${attribute(content.ui.resourceEntries, "aria-label")}>
          ${enabled(view.items).map((item) => `<div role="listitem">${entry(item)}</div>`).join("")}
        </div>
      </section>`)
    .join("");
  const main = `
    <header class="resource-page-header">
      <a class="home-link resource-home-link" href="../">${icons.back}${text(content.ui.home)}</a>
      <div class="resource-page-copy">
        ${text(content.resourcePage.title, "h1")}
        ${richText(content.resourcePage.introduction)}
      </div>
    </header>
    ${navigation}
    <div class="resource-view-stack">${panels}</div>`;
  return render(main, "resource-page-shell");
};

export const renderWhupanoRedirect = (pathname) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <meta http-equiv="refresh" content="0;url=${escapeHtml(pathname)}" />
    <title>WHUPano</title>
  </head>
  <body>
    <main><a href="${escapeHtml(pathname)}">Open WHUPano</a></main>
  </body>
</html>`;

export const renderMaintenancePage = () => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Hello World</title>
    <style>
      :root {
        color-scheme: light dark;
        font-family: Arial, Helvetica, sans-serif;
        background: #fff;
        color: #111;
      }

      @media (prefers-color-scheme: dark) {
        :root {
          background: #111;
          color: #f5f5f5;
        }
      }

      html,
      body {
        min-height: 100%;
        margin: 0;
      }

      body {
        display: grid;
        min-height: 100vh;
        place-items: center;
        padding: 24px;
        box-sizing: border-box;
      }

      h1 {
        margin: 0;
        font-size: clamp(2rem, 8vw, 5rem);
        font-weight: 500;
        letter-spacing: -0.06em;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>Hello World</h1>
    </main>
  </body>
</html>`;
