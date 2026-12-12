const messages = {
  requiredString: "must be a non-empty string",
  string: "must be a string",
  nonEmptyArray: "must be a non-empty array",
  boolean: "must be true or false",
  identifier: "must use lowercase letters, digits, and hyphens",
  array: "must be an array",
  object: "must be an object",
  duplicateId: "duplicate id {id}",
  relativeAsset: "must be relative to public/ and may not contain ..",
  outsidePublic: "resolves outside public/",
  missingAsset: "missing file public/{value}",
  assetList: "must be an array with at least two assets",
  duplicateAsset: "may not contain duplicates",
  whitespace: "may not have surrounding whitespace",
  httpOnly: "must use http or https",
  validUrl: "must be a valid URL",
  noSchemeRelative: "scheme-relative URLs are not allowed",
  validEmail: "must be a valid email address",
  dateFormat: "must use YYYY-MM; 20XX/20XY are allowed placeholders",
  chronological: "must not be earlier than startDate",
  motionType: "must be image or video",
  motionSourceType: "extension does not match {type}",
  missingUiLabel: "missing ui.{key} label",
  exactlyResearchItems: "must contain exactly three enabled items",
  yearFormat: "must be a four-digit year or 20XX/20XY placeholder",
  unknownAuthor: "unknown author {id}",
  duplicateAuthor: "duplicate author {id}",
  missingPublicationPage: "assign a publication title link to /papars/{slug}/",
  duplicatePublicationPage: "another publication already uses /papars/{slug}/",
  atLeastOneView: "must contain at least one enabled view",
  atLeastOneItem: "must contain at least one enabled item",
  reservedViewId: "{id} is reserved by the resources page",
  unsupportedChoice: "unsupported value {value}",
  defaultChoice: "must exist in {field}",
  modeOrder: "must contain auto, light, dark in this order",
  unsupportedSection: "unsupported section {id}",
  resourceIds: "IDs and order must match the homepage resources section",
  resourceEnabled: "must match the corresponding homepage resource",
  missingSection: "missing {id} section",
  legacyLanguageField: "language field {key} is not supported",
  markdownPath: "must name a .md file directly under src/papers/; invalid path {source}",
  markdownMissing: "Markdown file does not exist: {source}",
  markdownRead: "cannot read Markdown file: {source}",
  markdownProjectPage: "Markdown body requires one of the existing /papars/* project pages",
  markdownFormula: "invalid formula in {source}: {message}",
  markdownInlineMath: "only inline formulas are allowed in {source}; put display formulas in the paper body",
  markdownHeading: "headings in {source} must start at ##; the page already has a title",
  markdownImage: "images in {source} must use /content/... paths; invalid image {value}",
  markdownImageDimensions: "cannot read WebP dimensions in {source}: {value}",
  markdownAnchor: "duplicate paper anchor in {source}: {value}",
  markdownReferenceTarget: "missing cross-reference target in {source}: {value}",
  markdownFigureLayout: "invalid figure layout in {source}: {value}",
  markdownFigureParagraph: "aside figure in {source} must immediately follow a text paragraph: {value}",
};

const interpolate = (template, params = {}) =>
  template.replaceAll(/\{(\w+)\}/g, (_, key) => String(params[key] ?? `{${key}}`));

export const validationMessages = messages;

export const formatValidationError = (error) => {
  if (typeof error === "string") return error;
  const message = messages[error.code] || error.code || "validation failed";
  return `${error.field}: ${interpolate(message, error.params)}`;
};
