import { existsSync, statSync } from "node:fs";
import path from "node:path";

import { renderMarkdown } from "../src/markdown.js";
import {
  findPublicPage,
  localLinkPathname,
  publicationPageSlug,
  publicationPageSlugs,
} from "../src/publication-pages.js";
import { readMarkdownImage, readPublicationMarkdown } from "./publication-markdown.js";

const supportedModes = new Set(["auto", "light", "dark"]);
const requiredUi = [
  "loading",
  "noscript",
  "skip",
  "personalLinks",
  "emails",
  "educationEmail",
  "personalEmail",
  "closeContact",
  "publicationLinks",
  "coFirst",
  "projectPageIntro",
  "projectLinks",
  "mode",
  "resourceLinks",
  "replaceLink",
  "cyclePortrait",
  "showMotion",
  "showProjectMotion",
  "backToTop",
  "lastUpdated",
  "home",
  "resourceCategories",
  "resourceEntries",
  "resourcePlaceholder",
  "openResource",
  ...supportedModes,
];
const imageExtensions = new Set([".avif", ".gif", ".jpeg", ".jpg", ".png", ".svg", ".webp"]);
const videoExtensions = new Set([".mp4", ".webm"]);
const reservedViewIds = new Set(["app", "main", "skip-link"]);
const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isFile = (absolute) => existsSync(absolute) && statSync(absolute).isFile();

export const validateContent = (content, publicRoot) => {
  if (!isObject(content)) return [{ field: "content", code: "object", params: {} }];
  const errors = [];
  const publicDirectory = path.resolve(publicRoot);
  const fail = (field, code, params = {}) => errors.push({ field, code, params });

  for (const key of ["site", "profile", "display", "ui", "resourcePage", "whupanoPage"]) {
    if (!isObject(content[key])) fail(key, "object");
  }
  if (isObject(content.profile) && !isObject(content.profile.portrait)) {
    fail("profile.portrait", "object");
  }
  for (const key of ["authors", "sections"]) {
    if (!Array.isArray(content[key])) fail(key, "array");
  }
  if (errors.length) return errors;

  const rejectLanguageFields = (value, field = "") => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => rejectLanguageFields(item, `${field}[${index}]`));
      return;
    }
    if (!isObject(value)) return;
    Object.entries(value).forEach(([key, item]) => {
      const childField = field ? `${field}.${key}` : key;
      if (key === "en" || key === "zh") {
        fail(childField, "legacyLanguageField", { key });
        return;
      }
      rejectLanguageFields(item, childField);
    });
  };

  const requiredString = (value, field) => {
    if (typeof value !== "string" || !value.trim()) {
      fail(field, "requiredString");
      return false;
    }
    return true;
  };

  const optionalString = (value, field) => {
    if (typeof value !== "string") {
      fail(field, "string");
      return false;
    }
    return true;
  };

  const checkMarkdown = (value, field, inline = true, source = field) => {
    const figureTokens = inline ? undefined : new Map();
    try {
      renderMarkdown(value, {
        inline,
        figureTokens,
        onLocalLink: (value) => href(value, field),
        onImage: (value) => asset(value, field) ? readMarkdownImage(value, publicDirectory) : undefined,
      });
      return figureTokens;
    } catch (error) {
      if (!error.code?.startsWith("markdown")) throw error;
      fail(field, error.code, { source, ...error.params });
    }
  };

  const richString = (value, field) => {
    if (requiredString(value, field)) checkMarkdown(value, field);
  };

  const publicationMarkdown = (item, field) => {
    const value = item.bodyMarkdownPath;
    const bodyField = `${field}.bodyMarkdownPath`;
    if (value === undefined || value === "") return;
    if (!optionalString(value, bodyField)) return;
    if (!publicationPageSlug(item.titleUrl)) {
      fail(bodyField, "markdownProjectPage");
      return;
    }
    try {
      const source = readPublicationMarkdown(value, path.dirname(publicDirectory));
      if (source.trim()) return checkMarkdown(source, bodyField, false, value);
    } catch (error) {
      if (!error.code?.startsWith("markdown")) throw error;
      fail(bodyField, error.code, error.params);
    }
  };

  const stringList = (value, field) => {
    if (!Array.isArray(value) || !value.length) {
      fail(field, "nonEmptyArray");
      return;
    }
    value.forEach((item, index) => requiredString(item, `${field}[${index}]`));
  };

  const enabled = (value, field) => {
    if (typeof value !== "boolean") fail(field, "boolean");
  };

  const identifier = (value, field) => {
    if (!requiredString(value, field)) return;
    if (!/^[a-z][a-z0-9-]*$/.test(value)) {
      fail(field, "identifier");
    }
  };

  const list = (value, field, validate) => {
    if (!Array.isArray(value)) {
      fail(field, "array");
      return;
    }
    const ids = new Set();
    value.forEach((item, index) => {
      const itemField = `${field}[${index}]`;
      if (!isObject(item)) {
        fail(itemField, "object");
        return;
      }
      identifier(item.id, `${itemField}.id`);
      if (typeof item.id === "string" && ids.has(item.id)) fail(`${itemField}.id`, "duplicateId", { id: item.id });
      ids.add(item.id);
      validate(item, itemField);
    });
  };

  const publicAsset = (value) => {
    const absolute = path.resolve(publicDirectory, value);
    return absolute.startsWith(`${publicDirectory}${path.sep}`) ? absolute : null;
  };

  const asset = (value, field, optional = false) => {
    if (optional && value === "") return;
    if (!requiredString(value, field)) return;
    if (path.isAbsolute(value) || value.split("/").includes("..")) {
      fail(field, "relativeAsset");
      return;
    }
    const absolute = publicAsset(value);
    if (!absolute) {
      fail(field, "outsidePublic");
      return;
    }
    if (!isFile(absolute)) {
      fail(field, "missingAsset", { value });
      return;
    }
    return absolute;
  };

  const assetList = (values, field) => {
    if (!Array.isArray(values) || values.length < 2) {
      fail(field, "assetList");
      return;
    }
    if (new Set(values).size !== values.length) fail(field, "duplicateAsset");
    values.forEach((value, index) => asset(value, `${field}[${index}]`));
  };

  const href = (value, field) => {
    if (!optionalString(value, field)) return;
    if (!value) return;
    if (value !== value.trim()) {
      fail(field, "whitespace");
      return;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
      try {
        const url = new URL(value);
        if (!["http:", "https:"].includes(url.protocol)) {
          fail(field, "httpOnly");
        }
      } catch {
        fail(field, "validUrl");
      }
      return;
    }
    if (value.startsWith("//")) {
      fail(field, "noSchemeRelative");
      return;
    }
    const pathname = localLinkPathname(value);
    if (!pathname || findPublicPage(value)) return;
    let relative;
    try {
      relative = decodeURIComponent(pathname.replace(/^\//, ""));
    } catch {
      fail(field, "validUrl");
      return;
    }
    if (relative.includes("\\") || relative.includes("\0") || relative.split("/").includes("..")) {
      fail(field, "validUrl");
      return;
    }
    const absolute = publicAsset(relative);
    if (!absolute) {
      fail(field, "outsidePublic");
      return;
    }
    if ((!pathname.endsWith("/") && isFile(absolute)) || isFile(path.join(absolute, "index.html"))) return;
    fail(field, "missingAsset", { value: relative });
  };

  const email = (value, field) => {
    if (!requiredString(value, field)) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      fail(field, "validEmail");
    }
  };

  const date = (value, field) => {
    if (!requiredString(value, field)) return false;
    if (!/^(?:\d{4}|20X[X-Y])-(?:0[1-9]|1[0-2])$/.test(value)) {
      fail(field, "dateFormat");
      return false;
    }
    return /^\d{4}-/.test(value);
  };

  const chronological = (start, end, field) => {
    const realStart = date(start, `${field}.startDate`);
    const realEnd = end === "TBD" ? false : date(end, `${field}.endDate`);
    if (realStart && realEnd && start > end) {
      fail(`${field}.endDate`, "chronological");
    }
  };

  const linkList = (value, field) =>
    list(value, field, (item, itemField) => {
      requiredString(item.label, `${itemField}.label`);
      href(item.href, `${itemField}.href`);
    });

  const authorIds = new Set();
  const validateAuthors = (value, field) =>
    list(value, field, (author, authorField) => {
      if (typeof author.id === "string") authorIds.add(author.id);
      requiredString(author.name, `${authorField}.name`);
      href(author.href, `${authorField}.href`);
    });

  const teaser = (value, field) => {
    if (!isObject(value)) {
      fail(field, "object");
      return;
    }
    asset(value.poster, `${field}.poster`);
    requiredString(value.alt, `${field}.alt`);
    if (value.motion == null) return;
    if (!isObject(value.motion)) {
      fail(`${field}.motion`, "object");
      return;
    }
    if (!["image", "video"].includes(value.motion.type)) {
      fail(`${field}.motion.type`, "motionType");
      return;
    }
    if (!requiredString(value.motion.src, `${field}.motion.src`)) return;
    asset(value.motion.src, `${field}.motion.src`);
    const extension = path.extname(value.motion.src).toLowerCase();
    const allowed = value.motion.type === "video" ? videoExtensions : imageExtensions;
    if (!allowed.has(extension)) {
      fail(`${field}.motion.src`, "motionSourceType", { type: value.motion.type });
    }
  };

  const validateContact = (section, field) => {
    list(section.emails, `${field}.emails`, (item, itemField) => {
      enabled(item.enabled, `${itemField}.enabled`);
      if (requiredString(item.type, `${itemField}.type`) && !content.ui[`${item.type}Email`]) {
        fail(`${itemField}.type`, "missingUiLabel", { key: `${item.type}Email` });
      }
      email(item.address, `${itemField}.address`);
      asset(item.icon, `${itemField}.icon`);
    });

    const validateProfileLink = (item, itemField) => {
      enabled(item.enabled, `${itemField}.enabled`);
      identifier(item.platform, `${itemField}.platform`);
      requiredString(item.label, `${itemField}.label`);
      href(item.href, `${itemField}.href`);
      asset(item.icon, `${itemField}.icon`);
    };

    list(section.academicLinks, `${field}.academicLinks`, validateProfileLink);
    list(section.socialLinks, `${field}.socialLinks`, (item, itemField) => {
      validateProfileLink(item, itemField);
      asset(item.qr, `${itemField}.qr`, true);
      optionalString(item.account, `${itemField}.account`);
      if (item.qr) {
        requiredString(item.account, `${itemField}.account`);
        requiredString(item.qrAlt, `${itemField}.qrAlt`);
      }
    });
  };

  const validateResearch = (section, field) => {
    if (
      Array.isArray(section.items) &&
      section.items.filter((item) => isObject(item) && item.enabled).length !== 3
    ) {
      fail(`${field}.items`, "exactlyResearchItems");
    }
    list(section.items, `${field}.items`, (item, itemField) => {
      enabled(item.enabled, `${itemField}.enabled`);
      requiredString(item.title, `${itemField}.title`);
      stringList(item.keywords, `${itemField}.keywords`);
      richString(item.description, `${itemField}.description`);
      if (!isObject(item.image)) {
        fail(`${itemField}.image`, "object");
        return;
      }
      asset(item.image.src, `${itemField}.image.src`);
      requiredString(item.image.alt, `${itemField}.image.alt`);
    });
  };

  const validateProjectPage = (project, field, figures) => {
    if (!isObject(project)) {
      fail(field, "object");
      return;
    }
    const used = new Set();
    const selection = (entry, path) => {
      if (!isObject(entry)) {
        fail(path, "object");
        return;
      }
      requiredString(entry.caption, `${path}.caption`);
      const key = `${path}.figure`;
      const number = entry.figure;
      if (!requiredString(number, key)) return;
      if (!/^S?[1-9]\d*$/.test(number)) {
        fail(key, "projectFigureNumber");
      } else if (used.has(number)) {
        fail(key, "projectFigureDuplicate", { value: number });
      } else if (figures && !figures.has(number)) {
        fail(key, "projectFigureMissing", { value: number });
      }
      used.add(number);
    };
    requiredString(project.overview, `${field}.overview`);
    selection(project.hero, `${field}.hero`);
    selection(project.method, `${field}.method`);
    list(project.results, `${field}.results`, (entry, path) => {
      requiredString(entry.title, `${path}.title`);
      selection(entry, path);
    });
  };

  const validatePublications = (section, field) => {
    const assignedPages = new Set();
    list(section.items, `${field}.items`, (item, itemField) => {
      enabled(item.enabled, `${itemField}.enabled`);
      if (requiredString(item.year, `${itemField}.year`) && !/^(?:\d{4}|20X[X-Y])$/.test(item.year)) {
        fail(`${itemField}.year`, "yearFormat");
      }
      requiredString(item.venueShort, `${itemField}.venueShort`);
      requiredString(item.title, `${itemField}.title`);
      href(item.titleUrl, `${itemField}.titleUrl`);
      const slug = publicationPageSlug(item.titleUrl);
      if (slug) {
        if (assignedPages.has(slug)) fail(`${itemField}.titleUrl`, "duplicatePublicationPage", { slug });
        assignedPages.add(slug);
      }
      const authorIdsInPublication = new Set();
      list(item.authors, `${itemField}.authors`, (author, authorField) => {
        identifier(author.authorId, `${authorField}.authorId`);
        if (typeof author.authorId !== "string") return;
        if (!authorIds.has(author.authorId)) {
          fail(`${authorField}.authorId`, "unknownAuthor", { id: author.authorId });
        }
        if (authorIdsInPublication.has(author.authorId)) {
          fail(`${authorField}.authorId`, "duplicateAuthor", { id: author.authorId });
        }
        authorIdsInPublication.add(author.authorId);
        if (author.coFirst !== undefined) {
          enabled(author.coFirst, `${authorField}.coFirst`);
        }
      });
      requiredString(item.venue, `${itemField}.venue`);
      requiredString(item.note, `${itemField}.note`);
      linkList(item.links, `${itemField}.links`);
      teaser(item.teaser, `${itemField}.teaser`);
      const figures = publicationMarkdown(item, itemField);
      if (item.projectPage !== undefined) {
        if (!slug) fail(`${itemField}.titleUrl`, "projectPageUrl");
        validateProjectPage(item.projectPage, `${itemField}.projectPage`, figures);
      }
    });
    if (Array.isArray(section.items)) {
      for (const slug of publicationPageSlugs) {
        if (!assignedPages.has(slug)) fail(`${field}.items`, "missingPublicationPage", { slug });
      }
    }
  };

  const validateEducation = (section, field) =>
    list(section.items, `${field}.items`, (item, itemField) => {
      enabled(item.enabled, `${itemField}.enabled`);
      chronological(item.startDate, item.endDate, itemField);
      requiredString(item.institution, `${itemField}.institution`);
      requiredString(item.degree, `${itemField}.degree`);
      requiredString(item.detail, `${itemField}.detail`);
      list(item.highlights, `${itemField}.highlights`, (highlight, highlightField) => {
        requiredString(highlight.text, `${highlightField}.text`);
        href(highlight.href, `${highlightField}.href`);
      });
      asset(item.logo, `${itemField}.logo`);
      requiredString(item.logoAlt, `${itemField}.logoAlt`);
      href(item.institutionUrl, `${itemField}.institutionUrl`);
    });

  const validateProjects = (section, field) =>
    list(section.items, `${field}.items`, (item, itemField) => {
      enabled(item.enabled, `${itemField}.enabled`);
      requiredString(item.title, `${itemField}.title`);
      href(item.titleUrl, `${itemField}.titleUrl`);
      richString(item.description, `${itemField}.description`);
      linkList(item.links, `${itemField}.links`);
      teaser(item.teaser, `${itemField}.teaser`);
    });

  const validateResources = (section, field) =>
    list(section.items, `${field}.items`, (item, itemField) => {
      enabled(item.enabled, `${itemField}.enabled`);
      requiredString(item.title, `${itemField}.title`);
    });

  const validateResourcePage = (value, field) => {
    requiredString(value.title, `${field}.title`);
    requiredString(value.metaTitle, `${field}.metaTitle`);
    requiredString(value.description, `${field}.description`);
    richString(value.introduction, `${field}.introduction`);
    if (
      !Array.isArray(value.views) ||
      !value.views.some((view) => isObject(view) && view.enabled)
    ) {
      fail(`${field}.views`, "atLeastOneView");
    }
    list(value.views, `${field}.views`, (view, viewField) => {
      if (reservedViewIds.has(view.id)) fail(`${viewField}.id`, "reservedViewId", { id: view.id });
      enabled(view.enabled, `${viewField}.enabled`);
      requiredString(view.title, `${viewField}.title`);
      richString(view.description, `${viewField}.description`);
      if (
        !Array.isArray(view.items) ||
        !view.items.some((item) => isObject(item) && item.enabled)
      ) {
        fail(`${viewField}.items`, "atLeastOneItem");
      }
      list(view.items, `${viewField}.items`, (item, itemField) => {
        enabled(item.enabled, `${itemField}.enabled`);
        requiredString(item.title, `${itemField}.title`);
        richString(item.description, `${itemField}.description`);
        href(item.href, `${itemField}.href`);
      });
    });
  };

  const sectionValidators = {
    contact: validateContact,
    research: validateResearch,
    publications: validatePublications,
    education: validateEducation,
    projects: validateProjects,
    resources: validateResources,
  };

  const validateChoiceList = (values, field, supported) => {
    if (!Array.isArray(values) || !values.length) {
      fail(field, "nonEmptyArray");
      return;
    }
    const unique = new Set(values);
    if (unique.size !== values.length) fail(field, "duplicateAsset");
    values.forEach((value, index) => {
      if (requiredString(value, `${field}[${index}]`) && !supported.has(value)) {
        fail(`${field}[${index}]`, "unsupportedChoice", { value });
      }
    });
  };

  rejectLanguageFields(content);
  requiredString(content.site.title, "site.title");
  requiredString(content.site.description, "site.description");
  const { whupanoPage } = content;
  for (const key of ["title", "subtitle", "description", "resolution", "access"]) {
    requiredString(whupanoPage[key], `whupanoPage.${key}`);
  }
  email(whupanoPage.email, "whupanoPage.email");
  asset(whupanoPage.manifest, "whupanoPage.manifest");
  list(whupanoPage.specs, "whupanoPage.specs", (spec, field) => {
    requiredString(spec.label, `${field}.label`);
    requiredString(spec.value, `${field}.value`);
    if (spec.note !== undefined) requiredString(spec.note, `${field}.note`);
  });
  requiredString(content.profile.name, "profile.name");
  requiredString(content.profile.role, "profile.role");
  richString(content.profile.introduction, "profile.introduction");
  requiredString(content.profile.initials, "profile.initials");
  assetList(content.profile.portrait.sources, "profile.portrait.sources");
  requiredString(content.profile.portrait.alt, "profile.portrait.alt");
  validateAuthors(content.authors, "authors");
  validateResourcePage(content.resourcePage, "resourcePage");

  validateChoiceList(content.display.modes, "display.modes", supportedModes);
  if (
    Array.isArray(content.display.modes) &&
    (content.display.modes.length !== supportedModes.size ||
      [...supportedModes].some((mode, index) => content.display.modes[index] !== mode))
  ) {
    fail("display.modes", "modeOrder");
  }
  if (
    Array.isArray(content.display.modes) &&
    !content.display.modes.includes(content.display.defaultMode)
  ) {
    fail("display.defaultMode", "defaultChoice", { field: "display.modes" });
  }

  requiredUi.forEach((key) => requiredString(content.ui[key], `ui.${key}`));

  const configuredSections = new Set();
  list(content.sections, "sections", (section, field) => {
    enabled(section.enabled, `${field}.enabled`);
    requiredString(section.title, `${field}.title`);
    if (typeof section.id !== "string") return;
    if (!Object.hasOwn(sectionValidators, section.id)) {
      fail(`${field}.id`, "unsupportedSection", { id: section.id });
      return;
    }
    configuredSections.add(section.id);
    sectionValidators[section.id](section, field);
  });

  const resources = content.sections.find((section) => section?.id === "resources")?.items;
  const views = content.resourcePage.views;
  if (Array.isArray(resources) && Array.isArray(views) && resources.every(isObject) && views.every(isObject)) {
    if (resources.length !== views.length || resources.some((item, index) => item.id !== views[index].id)) {
      fail("resourcePage.views", "resourceIds");
    } else {
      resources.forEach((item, index) => {
        if (item.enabled !== views[index].enabled) fail(`resourcePage.views[${index}].enabled`, "resourceEnabled");
      });
    }
  }

  Object.keys(sectionValidators).forEach((id) => {
    if (!configuredSections.has(id)) fail("sections", "missingSection", { id });
  });

  return errors;
};
