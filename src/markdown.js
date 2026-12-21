import MarkdownIt from "markdown-it";
import { tex } from "@mdit/plugin-tex";
import katex from "katex";
import { isExternal } from "./html.js";
import { installPaperReferences } from "./paper-references.js";
import { publicHref } from "./publication-pages.js";

const markdownError = (code, params = {}) =>
  Object.assign(new Error(code), { code, params });

const safeLink = (url) => {
  const hasControl = [...url].some((character) => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127);
  if (hasControl || url.includes("\\") || url.startsWith("//")) return false;
  if (url.split(/[/?#]/).includes("..")) return false;
  const scheme = url.match(/^([a-z][a-z0-9+.-]*):/i);
  return !scheme || ["http", "https", "mailto"].includes(scheme[1].toLowerCase());
};

const imageDetails = (token, onImage) => {
  const src = token.attrGet("src");
  let decoded;
  try {
    decoded = decodeURIComponent(src);
  } catch {
    throw markdownError("markdownImage", { value: src });
  }
  if (!decoded.startsWith("/content/") || !safeLink(decoded)) {
    throw markdownError("markdownImage", { value: src });
  }
  return { src, ...onImage?.(decoded.slice(1)) };
};

const createParser = (inline) => {
  const parser = new MarkdownIt({ html: false, linkify: false, typographer: false });
  parser.validateLink = safeLink;
  const normalizeLink = parser.normalizeLink.bind(parser);
  parser.normalizeLink = (value) => publicHref(normalizeLink(value));

  parser.use(tex, {
    delimiters: "all",
    mathFence: false,
    allowInlineWithSpace: false,
    render: (source, displayMode) => {
      if (inline && displayMode) throw markdownError("markdownInlineMath");
      try {
        const html = katex.renderToString(source, {
          displayMode,
          output: "htmlAndMathml",
          trust: false,
          throwOnError: true,
          strict: "error",
          macros: {},
        });
        return displayMode
          ? `<span class="math-scroll" role="region" aria-label="Equation" tabindex="0">${html}</span>`
          : html;
      } catch (error) {
        if (!(error instanceof katex.ParseError)) throw error;
        throw markdownError("markdownFormula", { message: error.message });
      }
    },
  });

  const linkOpen = parser.renderer.rules.link_open ||
    ((tokens, index, options, _env, renderer) => renderer.renderToken(tokens, index, options));
  parser.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
    const href = tokens[index].attrGet("href");
    if (isExternal(href)) {
      tokens[index].attrSet("target", "_blank");
      tokens[index].attrSet("rel", "noopener noreferrer");
    } else if (href.startsWith("/")) {
      env.onLocalLink?.(href);
    }
    return linkOpen(tokens, index, options, env, renderer);
  };

  if (inline) {
    parser.disable("image");
    parser.inline.ruler.before("escape", "inline_display_math_guard", (state) => {
      if (state.src.startsWith("$$", state.pos) || state.src.startsWith("\\[", state.pos)) {
        throw markdownError("markdownInlineMath");
      }
      return false;
    });
    return parser;
  }

  parser.core.ruler.after("inline", "paper_structure", (state) => {
    const anchors = new Set();
    for (let index = 0; index < state.tokens.length; index += 1) {
      const token = state.tokens[index];
      if (token.type === "heading_open") {
        if (token.tag === "h1") throw markdownError("markdownHeading");
        const title = state.tokens[index + 1].children
          .map((child) => child.content || "").join("");
        const base = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "untitled"}`;
        let id = base;
        let suffix = 2;
        while (anchors.has(id)) id = `${base}-${suffix++}`;
        anchors.add(id);
        token.attrSet("id", id);
        state.env.headings?.push({ id, title, level: Number(token.tag.slice(1)) });
      }
      if (token.type !== "paragraph_open" || token.level !== 0) continue;
      const children = state.tokens[index + 1]?.children;
      if (children?.length !== 1 || children[0].type !== "image") continue;
      const caption = state.tokens[index + 4];
      const number = caption?.type === "inline" && caption.content.match(/^\*\*Figure (S?\d+)\.\*\*(?:\s|$)/)?.[1];
      if (state.tokens[index + 3]?.type !== "paragraph_open" || !number) continue;
      const id = `figure-${number.toLowerCase()}`;
      if (anchors.has(id)) throw markdownError("markdownAnchor", { value: id });
      anchors.add(id);
      const title = children[0].attrGet("title");
      const layout = title?.startsWith("layout:") ? title.slice(7) : "wide";
      if (!["wide", "half", "aside"].includes(layout)) {
        throw markdownError("markdownFigureLayout", { value: title });
      }
      if (title?.startsWith("layout:")) {
        children[0].attrs = children[0].attrs.filter(([name]) => name !== "title");
      }
      token.tag = "figure";
      token.attrSet("id", id);
      token.attrSet("class", `paper-figure${layout !== "wide" ? " paper-figure-half" : ""}`);
      token.meta = { layout };
      children[0].meta = { figureNumber: number };
      state.env.figureTokens?.set(number, children[0]);
      const closing = state.tokens[index + 2];
      closing.tag = "figure";
      const openingCaption = state.tokens[index + 3];
      openingCaption.tag = "figcaption";
      const closingCaption = state.tokens[index + 5];
      closingCaption.tag = "figcaption";
      state.tokens.splice(index + 2, 4, openingCaption, caption, closingCaption, closing);
    }
  });

  parser.core.ruler.after("paper_structure", "paper_figure_rows", (state) => {
    const structured = [];
    for (let index = 0; index < state.tokens.length; index += 1) {
      const token = state.tokens[index];
      if (token.tag !== "figure" || token.meta?.layout !== "aside") {
        structured.push(token);
        continue;
      }
      const [opening, paragraph, closing] = structured.slice(-3);
      if (opening?.type !== "paragraph_open" || opening.tag !== "p" || opening.level !== 0 ||
          paragraph?.type !== "inline" || closing?.tag !== "p" ||
          paragraph.children.some((child) => child.type === "image" || child.block)) {
        throw markdownError("markdownFigureParagraph", { value: token.attrGet("id") });
      }
      const rowOpen = new state.Token("paper_figure_row_open", "div", 1);
      rowOpen.block = true;
      rowOpen.attrSet("class", "paper-figure-row");
      const rowClose = new state.Token("paper_figure_row_close", "div", -1);
      rowClose.block = true;
      structured.splice(structured.length - 3, 0, rowOpen);
      structured.push(...state.tokens.slice(index, index + 6), rowClose);
      index += 5;
    }
    state.tokens = structured;
  });

  installPaperReferences(parser, markdownError);

  parser.renderer.rules.table_open = (tokens, index, options, _env, renderer) =>
    `<div class="prose-scroll" role="region" aria-label="Table" tabindex="0">${renderer.renderToken(tokens, index, options)}`;
  parser.renderer.rules.table_close = (tokens, index, options, _env, renderer) =>
    `${renderer.renderToken(tokens, index, options)}</div>`;
  for (const rule of ["fence", "code_block"]) {
    const renderCode = parser.renderer.rules[rule];
    parser.renderer.rules[rule] = (tokens, index, options, env, renderer) =>
      renderCode(tokens, index, options, env, renderer).replace("<pre>", '<pre tabindex="0" aria-label="Code">');
  }
  const image = parser.renderer.rules.image;
  parser.renderer.rules.image = (tokens, index, options, env, renderer) => {
    const token = tokens[index];
    const { src, width, height } = imageDetails(token, env.onImage);
    if (width && height) {
      token.attrSet("width", String(width));
      token.attrSet("height", String(height));
    }
    token.attrSet("loading", "lazy");
    token.attrSet("decoding", "async");
    const html = image(tokens, index, options, env, renderer);
    return token.meta?.figureNumber
      ? `<a class="paper-figure-image" href="${parser.utils.escapeHtml(src)}"><span class="visually-hidden">Open full-size figure ${token.meta.figureNumber}. </span>${html}</a>`
      : html;
  };
  return parser;
};

const inlineParser = createParser(true);
const blockParser = createParser(false);

// Parse the same numbered figures as the reader, without typesetting the full paper.
export const projectFigures = (source, selections, onImage) => {
  const figureTokens = new Map();
  blockParser.parse(source, { figureTokens });
  const figures = new Map();
  for (const { figure } of selections) {
    const token = figureTokens.get(figure);
    if (!token) throw new Error(`Project figure ${figure} is missing from the manuscript.`);
    const alt = blockParser.renderer.renderInlineAsText(token.children, blockParser.options, {});
    figures.set(figure, { ...imageDetails(token, onImage), alt });
  }
  return figures;
};

export const renderMarkdown = (source, { inline = false, ...env } = {}) => {
  const parser = inline ? inlineParser : blockParser;
  return inline ? parser.renderInline(source, env) : parser.render(source, env);
};
