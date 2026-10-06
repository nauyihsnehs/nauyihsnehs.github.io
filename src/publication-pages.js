export const publicationPageSlugs = ["illumination-explorer", "illumidiff", "stglight"];

export const publicationPageSlug = (href) => {
  if (typeof href !== "string") return "";
  const match = href.replace(/^(?:\.\/|\/)/, "").match(/^papars\/([a-z0-9-]+)\/$/);
  return match && publicationPageSlugs.includes(match[1]) ? match[1] : "";
};
