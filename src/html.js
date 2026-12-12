import { publicHref } from "./publication-pages.js";

export const escapeHtml = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export const isExternal = (href) => /^https?:/i.test(href);

export const hrefAttributes = (href) => {
  const target = isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
  return `href="${escapeHtml(publicHref(href))}"${target}`;
};
