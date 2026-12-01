import { applyAppearance } from "./appearance.js";
import { renderMarkdown } from "./markdown.js";
import { publicationPageSlug } from "./publication-pages.js";

const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const publicationYear = (item) =>
  `${escape(item.venueShort)} ${escape(item.year)}`;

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
  if (id !== "paper") return linkIconPaths[id] || "";
  const publisher = String(venue).toLowerCase();
  return publisher.includes("acm")
    ? "icons/acm.svg"
    : publisher.includes("ieee")
      ? "icons/ieee.svg"
      : "";
};

// Inline mask-image URLs resolve against the page, including after Vite rebases them.
const maskIcon = (className, path) =>
  `<span class="${className}" aria-hidden="true" style="mask-image:url('/${escape(path.replaceAll("'", "%27"))}')"></span>`;

const linkIcon = (id, venue = "") => {
  const path = linkIconPath(id, venue);
  return path ? maskIcon("link-icon", path) : "";
};

const linkLabel = (item, venue = "") =>
  `${linkIcon(item.id, venue)}${escape(item.label)}`;

const modeIcons = {
  auto: '<svg data-mode-icon="auto" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5"/><path class="mode-icon-fill" d="M12 4.5a7.5 7.5 0 0 1 0 15Z"/></svg>',
  light: '<svg data-mode-icon="light" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></svg>',
  dark: '<svg data-mode-icon="dark" aria-hidden="true" viewBox="0 0 24 24"><path d="M19.5 15.3A8 8 0 0 1 8.7 4.5a8 8 0 1 0 10.8 10.8Z"/></svg>',
};

const publicHref = (href) => /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(href)
  ? href
  : `/${href.replace(/^\.\//, "")}`;

const linkAttributes = (href) =>
  /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")
    ? ' target="_blank" rel="noreferrer"'
    : "";

const createPage = (content, buildTime, metadata) => {
  const text = (value, tag = "span", attributes = "") =>
    `<${tag}${attributes}>${escape(value)}</${tag}>`;
  const richText = (value, className = "") =>
    `<p class="rich-text${className ? ` ${className}` : ""}">${renderMarkdown(value, { inline: true })}</p>`;
  const attribute = (value, name) =>
    `${name}="${escape(value)}"`;
  const enabled = (items) => items.filter((item) => item.enabled);
  const directory = new Map((content.authors || []).map((author) => [author.id, author]));
  const links = (items, venue = "") =>
    items
      .map((item) =>
        item.href
          ? `<a href="${escape(publicHref(item.href))}"${linkAttributes(item.href)}>${linkLabel(item, venue)}${icons.arrow}</a>`
          : `<span data-empty-link title="${escape(content.ui.replaceLink)}">${linkLabel(item, venue)}<span aria-hidden="true">＋</span></span>`,
      )
      .join("");
  const authors = (items) => items.map(({ authorId, coFirst }) => {
    const { name, href } = directory.get(authorId);
    const author = href
      ? `<a href="${escape(publicHref(href))}"${linkAttributes(href)}>${escape(name)}</a>`
      : text(name);
    return author + (coFirst ? '<sup class="author-marker" aria-hidden="true">*</sup>' : "");
  }).join(", ");
  const authorNote = (items) =>
    items.some(({ coFirst }) => coFirst)
      ? `<p class="publication-author-note"><span aria-hidden="true">*</span> ${text(content.ui.coFirst)}</p>`
      : "";
  const modeLabels = Object.fromEntries(content.display.modes.map((mode) =>
    [mode, `${content.ui.mode}: ${content.ui[mode]}`],
  ));
  const modeToggle = `<button class="floating-button mode-toggle" type="button" data-mode-toggle data-modes="${escape(JSON.stringify(content.display.modes))}" data-mode-labels="${escape(JSON.stringify(modeLabels))}" aria-label="${escape(modeLabels[content.display.defaultMode])}" disabled>${content.display.modes.map((mode) => modeIcons[mode]).join("")}</button>`;
  const render = (main, className = "", floatingControls = "") => {
    const body = `
      <a class="skip-link" id="skip-link" href="#main" ${attribute(content.ui.skip, "aria-label")}>${escape(content.ui.skip)}</a>
      <div class="floating-tools"><a class="floating-button back-to-top" data-back-to-top data-visible="false" href="#main" ${attribute(content.ui.backToTop, "aria-label")} title="${escape(content.ui.backToTop)}">${icons.up}</a>${floatingControls}${modeToggle}</div>
      <main id="main" class="page-shell${className ? ` ${className}` : ""}">
        ${main}
        <footer><span>© ${new Date(buildTime).getUTCFullYear()} ${text(content.profile.name)}</span><span>${text(content.ui.lastUpdated)} <time data-build-time datetime="${escape(buildTime)}">${escape(formatBuildTime(buildTime))}</time></span></footer>
      </main>
      `;
    return {
      body,
      title: metadata.title,
      description: metadata.description,
      htmlLang: "en",
      mode: content.display.defaultMode,
    };
  };
  return { attribute, authors, authorNote, enabled, links, render, richText, text };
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

export const renderSite = (content, buildTime) => {
  const { attribute, authors, authorNote, enabled, links, render, richText, text } = createPage(
    content,
    buildTime,
    content.site,
  );
  const asset = (path) => escape(path);
  const contactIcon = (icon) => maskIcon("contact-icon", icon);
  const externalIcon = ({ platform, label, href, icon }) =>
    href
      ? `<a class="profile-icon-link" data-platform="${platform}" href="${escape(href)}" target="_blank" rel="noreferrer" aria-label="${escape(label)}" title="${escape(label)}">${contactIcon(icon)}</a>`
      : `<span class="profile-icon-link profile-icon-link--empty" data-platform="${platform}" data-empty-label="${escape(label)}" role="img" aria-label="${escape(label)}" title="${escape(label)}: ${escape(content.ui.replaceLink)}">${contactIcon(icon)}</span>`;
  const popover = (item) => `
    <template data-contact-template="${item.platform}">
      <div class="profile-contact-popover" id="contact-popover-${item.platform}" data-contact-popover role="dialog" aria-modal="false" aria-labelledby="contact-popover-title-${item.platform}">
        <button class="contact-popover-close" type="button" data-contact-close ${attribute(content.ui.closeContact, "aria-label")} title="${escape(content.ui.closeContact)}">×</button>
        <strong id="contact-popover-title-${item.platform}">${escape(item.label)}</strong>
        <img src="./${asset(item.qr)}" ${attribute(item.qrAlt, "alt")} width="160" height="160" loading="lazy" decoding="async"/>
        <span class="contact-account">${escape(item.account)}</span>
      </div>
    </template>`;
  const socialIcon = (item) =>
    item.qr
      ? `<span class="contact-icon-anchor" data-contact-anchor="${item.platform}"><button class="profile-icon-link" type="button" data-platform="${item.platform}" data-qr-contact="${item.platform}" aria-label="${escape(item.label)}" title="${escape(item.label)}" aria-haspopup="dialog" aria-expanded="false" disabled>${contactIcon(item.icon)}</button>${popover(item)}</span>`
      : externalIcon(item);
  const motion = ({ type, src }) => type === "video"
    ? `<video class="media-alternate" data-motion-video data-src="./${asset(src)}" muted loop playsinline preload="none" aria-hidden="true"></video>`
    : `<img class="media-alternate" data-motion-image data-src="./${asset(src)}" alt="" aria-hidden="true"/>`;
  const teaser = (item, label) => {
    const poster = `<img class="media-primary" src="./${asset(item.poster)}" ${attribute(item.alt, "alt")} loading="lazy" decoding="async"/>`;
    return item.motion?.src
      ? `<button type="button" class="teaser-media swap-media" data-swap-media ${attribute(label, "aria-label")} aria-pressed="false" disabled>${poster}${motion(item.motion)}</button>`
      : `<div class="teaser-media">${poster}</div>`;
  };
  const date = (value) => {
    if (value === "TBD") return '<span class="education-date">TBD</span>';
    const [year, month] = value.split("-");
    const real = /^\d{4}$/.test(year);
    const english = real
      ? new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${value}-01T00:00:00Z`))
      : `${new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`2000-${month}-01T00:00:00Z`))} ${year}`;
    return `<time class="education-date" datetime="${value}">${english}</time>`;
  };
  const sectionRenderers = {
    contact: (section) => `
      <div class="contact-panel" data-contact-area role="group" ${attribute(content.ui.personalLinks, "aria-label")}>
        <div class="profile-email-row" role="group" ${attribute(content.ui.emails, "aria-label")}>${enabled(section.emails)
          .map((item) => {
            const label = content.ui[`${item.type}Email`];
            return `<a class="profile-email-link" href="mailto:${escape(item.address)}" data-email="${escape(item.address)}" title="${escape(label)}" aria-label="${escape(`${label}: ${item.address}`)}">${contactIcon(item.icon)}<span>${escape(item.address)}</span></a>`;
          })
          .join("")}</div>
        <div class="profile-icon-row" role="group" ${attribute(content.ui.personalLinks, "aria-label")}>${enabled(section.academicLinks).map(externalIcon).join("")}${enabled(section.socialLinks).map(socialIcon).join("")}</div>
      </div>`,
    research: (section) => {
      const items = enabled(section.items);
      const cards = items.map((item) => {
        const descriptionId = `research-description-${item.id}`;
        return `<article class="research-card" data-research-card="${item.id}" tabindex="0" aria-describedby="${descriptionId}"><div class="research-visual"><img src="./${asset(item.image.src)}" ${attribute(item.image.alt, "alt")} loading="lazy" decoding="async"/><p class="research-description" id="${descriptionId}"><span class="rich-text">${renderMarkdown(item.description, { inline: true })}</span></p></div><div class="research-copy">${text(item.title, "h3")}<ul class="research-keywords" ${attribute(item.title, "aria-label")}>${item.keywords.map((word) => `<li>${escape(word)}</li>`).join("")}</ul></div></article>`;
      }).join("");
      return `<div class="research-grid">${cards}</div>`;
    },
    publications: (section) =>
      `<div class="publication-list">${enabled(section.items)
        .map((item) => `<article class="publication-item">${teaser(item.teaser, content.ui.showMotion)}<div class="publication-copy"><p class="publication-meta">${publicationYear(item)} · ${text(item.venue)}</p><h3>${item.titleUrl ? `<a href="${escape(item.titleUrl)}"${linkAttributes(item.titleUrl)}>${escape(item.title)}</a>` : text(item.title)}</h3><p class="publication-authors">${authors(item.authors)}</p>${authorNote(item.authors)}<div class="publication-links" ${attribute(content.ui.publicationLinks, "aria-label")}>${links(item.links, item.venue)}</div></div></article>`)
        .join("")}</div>`,
    education: (section) =>
      `<div class="education-timeline">${enabled(section.items)
        .map((item) => `<article class="education-item"><div class="education-dates">${date(item.endDate)}${date(item.startDate)}</div><div class="education-copy${item.highlights?.length ? "" : " education-copy--compact"}">${item.institutionUrl ? `<a class="education-logo" href="${escape(item.institutionUrl)}" target="_blank" rel="noreferrer"><img src="./${asset(item.logo)}" ${attribute(item.logoAlt, "alt")} loading="lazy" decoding="async"/></a>` : `<span class="education-logo"><img src="./${asset(item.logo)}" ${attribute(item.logoAlt, "alt")} loading="lazy" decoding="async"/></span>`}<div class="education-text">${text(item.institution, "h3")}${text(item.degree, "p")}${text(item.detail, "p", ' class="secondary"')}</div>${item.highlights?.length ? `<ul class="education-highlights">${item.highlights.map((highlight) => `<li>${highlight.href ? `<a href="${escape(highlight.href)}" target="_blank" rel="noreferrer">${escape(highlight.text)}</a>` : text(highlight.text)}</li>`).join("")}</ul>` : ""}</div></article>`)
        .join("")}</div>`,
    projects: (section) =>
      `<div class="project-list">${enabled(section.items)
        .map((item) => `<article class="project-item">${teaser(item.teaser, content.ui.showProjectMotion)}<div class="project-copy"><h3>${item.titleUrl ? `<a href="${escape(item.titleUrl)}" target="_blank" rel="noreferrer">${escape(item.title)}</a>` : text(item.title)}</h3>${richText(item.description, "project-description")}<div class="project-links" ${attribute(content.ui.projectLinks, "aria-label")}>${links(item.links)}</div></div></article>`)
        .join("")}</div>`,
    resources: (section) =>
      `<div class="resource-grid" role="group" ${attribute(content.ui.resourceLinks, "aria-label")}>${enabled(section.items)
        .map((item) => `<a class="resource-card" href="./resources/#${item.id}">${text(item.title)}${icons.forward}</a>`)
        .join("")}</div>`,
  };

  const renderSection = (section) =>
    `<section class="content-section${section.id === "contact" ? " contact-section" : section.id === "research" ? " research-section" : section.id === "resources" ? " resources-section" : ""}" aria-labelledby="${section.id}-title"><h2 id="${section.id}-title">${icons[section.id]}${text(section.title)}</h2>${sectionRenderers[section.id](section)}</section>`;
  const sections = enabled(content.sections);
  const firstContact = sections[0]?.id === "contact" ? sections.shift() : null;
  const portraitSources = content.profile.portrait.sources.map(
    (source) => `./${source}`,
  );
  const portraitImage = `<img class="media-primary" data-portrait-image src="${escape(portraitSources[0])}" ${attribute(content.profile.portrait.alt, "alt")} width="480" height="640" decoding="async" fetchpriority="high"/>`;
  const profile = `
      <header class="profile-header">
        <button type="button" class="swap-media portrait-media" data-portrait-carousel data-portrait-index="0" data-portrait-sources="${escape(JSON.stringify(portraitSources))}" ${attribute(content.ui.cyclePortrait, "aria-label")} disabled>${portraitImage}</button>
        <div class="profile-copy"><h1>${text(content.profile.name)}</h1>${text(content.profile.role, "p", ' class="profile-role"')}${richText(content.profile.introduction, "profile-introduction")}</div>
      </header>`;
  const overview = firstContact
    ? `<div class="profile-overview">${profile}${renderSection(firstContact)}</div>`
    : profile;
  return render(overview + sections.map(renderSection).join(""));
};

export const renderPublicationPage = (content, buildTime, slug, { readBody, onImage } = {}) => {
  const publications = content.sections.find(({ id }) => id === "publications");
  const item = publications?.items.find(
    (publication) => publicationPageSlug(publication.titleUrl) === slug,
  );
  if (!item) throw new Error(`Unknown publication project page: ${slug}`);

  const metadata = {
    title: `${item.title} — ${content.profile.name}`,
    description: `${item.year} ${item.venue} publication by ${content.profile.name}.`,
  };
  const { attribute, authors, authorNote, links, render, text } = createPage(
    content,
    buildTime,
    metadata,
  );
  const pageLinks = item.links.filter(({ href }) => href !== item.titleUrl);
  const body = readBody?.(item.bodyMarkdownPath) ?? "";
  const headings = [];
  let bodyHtml = "";
  if (body.trim()) {
    try {
      bodyHtml = renderMarkdown(body, { onImage, headings });
    } catch (error) {
      throw new Error(`${item.bodyMarkdownPath}: ${error.params?.message || error.message}`, { cause: error });
    }
  }
  const contents = headings.filter(({ level }) => level === 2 || level === 3);
  const contentsHtml = contents.length
    ? `<details class="paper-contents-toggle" data-paper-contents><summary class="floating-button" aria-label="Contents" aria-controls="paper-contents">${icons.contents}</summary><nav id="paper-contents" class="paper-contents" aria-label="Contents"><p>Contents</p><ul>${contents.map(({ id, title, level }) => `<li${level === 3 ? ' class="paper-contents-subsection"' : ""}><a href="#${id}">${text(title)}</a></li>`).join("")}</ul></nav></details>`
    : "";
  const main = `
    <header class="paper-page-header">
      <a class="paper-page-back" href="../../">${icons.back}${text(content.ui.home)}</a>
      <div class="paper-page-heading">
        <p class="paper-page-meta">${publicationYear(item)} · ${text(item.venue)}</p>
        ${text(item.title, "h1", ' id="paper-title"')}
        <p class="paper-page-authors">${authors(item.authors)}</p>
        ${authorNote(item.authors)}
        <div class="paper-page-links" ${attribute(content.ui.publicationLinks, "aria-label")}>${links(pageLinks, item.venue)}</div>
      </div>
    </header>
    <section class="paper-page-body" aria-labelledby="paper-title">
      ${bodyHtml ? `<div class="paper-prose">${bodyHtml}</div>` : text(content.ui.projectPageIntro, "p", ' class="paper-page-intro"')}
    </section>`;
  return render(main, "paper-page-shell", contentsHtml);
};

export const renderResourcesPage = (content, buildTime) => {
  const metadata = {
    title: content.resourcePage.metaTitle,
    description: content.resourcePage.description,
  };
  const { attribute, enabled, render, richText, text } = createPage(
    content,
    buildTime,
    metadata,
  );
  const views = enabled(content.resourcePage.views);
  const entry = (item) => {
    const link = item.href
      ? `<a class="resource-entry-link" href="${escape(publicHref(item.href))}"${linkAttributes(item.href)} ${attribute(`${content.ui.openResource}: ${item.title}`, "aria-label")}>${text(content.ui.openResource)}${icons.arrow}</a>`
      : `<span class="resource-entry-link resource-entry-link--empty" data-empty-link title="${escape(content.ui.replaceLink)}">${text(content.ui.resourcePlaceholder)}<span aria-hidden="true">＋</span></span>`;
    return `<article class="resource-entry${item.href ? "" : " resource-entry--placeholder"}">${text(item.title, "h3")}${richText(item.description)}${link}</article>`;
  };
  const navigation = `
    <nav class="resource-category-nav" ${attribute(content.ui.resourceCategories, "aria-label")}>
      ${views.map((view) => `<a href="#${view.id}" data-resource-view-link="${view.id}">${text(view.title)}</a>`).join("")}
    </nav>`;
  const panels = views
    .map((view) => `
      <section class="resource-view" id="${view.id}" data-resource-view="${view.id}" aria-labelledby="${view.id}-title">
        <div class="resource-view-heading">
          ${text(view.title, "h2", ` id="${view.id}-title"`)}
          ${richText(view.description)}
        </div>
        <div class="resource-entry-grid" role="list" ${attribute(content.ui.resourceEntries, "aria-label")}>
          ${enabled(view.items).map((item) => `<div role="listitem">${entry(item)}</div>`).join("")}
        </div>
      </section>`)
    .join("");
  const main = `
    <header class="resource-page-header">
      <a class="resource-home-link" href="../">${icons.back}${text(content.ui.home)}</a>
      <div class="resource-page-copy">
        ${text(content.resourcePage.title, "h1")}
        ${richText(content.resourcePage.introduction)}
      </div>
    </header>
    ${navigation}
    <div class="resource-view-stack">${panels}</div>`;
  return render(main, "resource-page-shell");
};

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
