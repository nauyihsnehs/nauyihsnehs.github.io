import { existsSync, statSync } from "node:fs";
import path from "node:path";

import { renderMarkdown } from "../src/markdown.js";
import { publicationPageSlug } from "../src/publication-pages.js";
import { readMarkdownImage, readPublicationMarkdown } from "./publication-markdown.js";

export const validateContent = (content, publicRoot) => {
const errors = [];
const supportedSections = new Set([
  "contact",
  "research",
  "publications",
  "education",
  "projects",
  "resources",
]);
const supportedModes = new Set(["auto", "light", "dark"]);
const imageExtensions = new Set([".avif", ".gif", ".jpeg", ".jpg", ".png", ".svg", ".webp"]);
const videoExtensions = new Set([".mp4", ".webm"]);

const fail = (field, code, params = {}) => errors.push({ field, code, params });
const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

if (!isObject(content)) return [{ field: "content", code: "object", params: {} }];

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
  try {
    renderMarkdown(value, {
      inline,
      onImage: (value) => {
        asset(value, field);
        return existsSync(path.resolve(publicRoot, value))
          ? readMarkdownImage(value, publicRoot)
          : undefined;
      },
    });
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
    const source = readPublicationMarkdown(value, path.dirname(publicRoot));
    checkMarkdown(source, bodyField, false, value);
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
    if (ids.has(item.id)) fail(`${itemField}.id`, "duplicateId", { id: item.id });
    ids.add(item.id);
    validate(item, itemField);
  });
};

const asset = (value, field, optional = false) => {
  if (optional && value === "") return;
  if (!requiredString(value, field)) return;
  if (path.isAbsolute(value) || value.split("/").includes("..")) {
    fail(field, "relativeAsset");
    return;
  }
  const absolute = path.resolve(publicRoot, value);
  const insidePublic = absolute.startsWith(`${path.resolve(publicRoot)}${path.sep}`);
  if (!insidePublic) {
    fail(field, "outsidePublic");
    return;
  }
  if (!existsSync(absolute) || !statSync(absolute).isFile()) {
    fail(field, "missingAsset", { value });
  }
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
  if (value !== value.trim()) fail(field, "whitespace");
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
  const relative = value.replace(/^\.\//, "");
  const publicAbsolute = path.resolve(publicRoot, relative);
  const sourceAbsolute = path.resolve(path.dirname(publicRoot), relative);
  const isIndexPage = (candidate) =>
    existsSync(candidate) &&
    statSync(candidate).isDirectory() &&
    existsSync(path.join(candidate, "index.html")) &&
    statSync(path.join(candidate, "index.html")).isFile();
  if (
    (existsSync(publicAbsolute) && statSync(publicAbsolute).isFile()) ||
    isIndexPage(publicAbsolute) ||
    isIndexPage(sourceAbsolute)
  ) {
    return;
  }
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

const validateAuthors = (value, field) =>
  list(value, field, (author, authorField) => {
    requiredString(author.name, `${authorField}.name`);
    href(author.href, `${authorField}.href`);
  });

const authorIds = new Set(
  (Array.isArray(content.authors) ? content.authors : []).map(({ id }) => id),
);

const teaser = (value, field) => {
  if (!isObject(value)) {
    fail(field, "object");
    return;
  }
  asset(value.poster, `${field}.poster`);
  requiredString(value.alt, `${field}.alt`);
  if (!value.motion) return;
  if (!isObject(value.motion)) {
    fail(`${field}.motion`, "object");
    return;
  }
  if (!["image", "video"].includes(value.motion.type)) {
    fail(`${field}.motion.type`, "motionType");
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
    requiredString(item.type, `${itemField}.type`);
    if (!content.ui[`${item.type}Email`]) {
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

const validatePublications = (section, field) =>
  list(section.items, `${field}.items`, (item, itemField) => {
    enabled(item.enabled, `${itemField}.enabled`);
    if (!requiredString(item.year, `${itemField}.year`)) return;
    if (!/^(?:\d{4}|20X[X-Y])$/.test(item.year)) {
      fail(`${itemField}.year`, "yearFormat");
    }
    requiredString(item.venueShort, `${itemField}.venueShort`);
    requiredString(item.title, `${itemField}.title`);
    href(item.titleUrl, `${itemField}.titleUrl`);
    const authorIdsInPublication = new Set();
    list(item.authors, `${itemField}.authors`, (author, authorField) => {
      identifier(author.authorId, `${authorField}.authorId`);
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
    publicationMarkdown(item, itemField);
  });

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
  if (!isObject(value)) {
    fail(field, "object");
    return;
  }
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

rejectLanguageFields(content);
requiredString(content.site.title, "site.title");
requiredString(content.site.description, "site.description");
requiredString(content.profile.name, "profile.name");
requiredString(content.profile.role, "profile.role");
richString(content.profile.introduction, "profile.introduction");
requiredString(content.profile.initials, "profile.initials");
assetList(content.profile.portrait.sources, "profile.portrait.sources");
requiredString(content.profile.portrait.alt, "profile.portrait.alt");
validateAuthors(content.authors, "authors");
validateResourcePage(content.resourcePage, "resourcePage");

const validateChoiceList = (values, field, supported) => {
  if (!Array.isArray(values) || !values.length) {
    fail(field, "nonEmptyArray");
    return;
  }
  const unique = new Set(values);
  if (unique.size !== values.length) fail(field, "duplicateAsset");
  values.forEach((value, index) => {
    if (!supported.has(value)) fail(`${field}[${index}]`, "unsupportedChoice", { value });
  });
};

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
  ...(Array.isArray(content.display.modes) ? content.display.modes : []),
];
new Set(requiredUi).forEach((key) => requiredString(content.ui[key], `ui.${key}`));

list(content.sections, "sections", (section, field) => {
  enabled(section.enabled, `${field}.enabled`);
  requiredString(section.title, `${field}.title`);
  if (!supportedSections.has(section.id)) {
    fail(`${field}.id`, "unsupportedSection", { id: section.id });
    return;
  }
  sectionValidators[section.id](section, field);
});

const resourceSection = content.sections?.find(({ id }) => id === "resources");
const resourceIds = resourceSection?.items?.map(({ id }) => id) ?? [];
const viewIds = content.resourcePage?.views?.map(({ id }) => id) ?? [];
if (resourceIds.join("|") !== viewIds.join("|")) {
  fail(
    "resourcePage.views",
    "resourceIds",
  );
}
resourceSection?.items?.forEach((item, index) => {
  if (item.enabled !== content.resourcePage?.views?.[index]?.enabled) {
    fail(
      `resourcePage.views[${index}].enabled`,
      "resourceEnabled",
    );
  }
});

const configuredSections = new Set(content.sections?.map(({ id }) => id));
supportedSections.forEach((id) => {
  if (!configuredSections.has(id)) fail("sections", "missingSection", { id });
});

return errors;
};
