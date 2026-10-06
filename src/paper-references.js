const objectReferences = /\b(Fig(?:ure)?s?|Tab(?:le)?s?|Eq(?:uation)?s?)\.?\s*(\(?S?\d+\)?(?:\s*(?:,\s*(?:and\s+)?|and\s+|to\s+|[–-]\s*)\(?S?\d+\)?)*)/gi;
const citations = /\[S?\d+(?:\s*[,–-]\s*S?\d+)*\]/gi;

const textToken = (state, content) => {
  const token = new state.Token("text", "", 0);
  token.content = content;
  return token;
};

const rewriteText = (state, children, pattern, replace, captionLabel) => {
  const rewritten = [];
  let linkDepth = 0;
  for (const child of children) {
    if (child.type === "link_open") linkDepth += 1;
    if (child.type === "link_close") linkDepth -= 1;
    if (child.type !== "text" || linkDepth || child.content === captionLabel) {
      rewritten.push(child);
      continue;
    }
    let end = 0;
    for (const match of child.content.matchAll(pattern)) {
      if (match.index > end) rewritten.push(textToken(state, child.content.slice(end, match.index)));
      rewritten.push(...(replace(match) || [textToken(state, match[0])]));
      end = match.index + match[0].length;
    }
    if (end < child.content.length) rewritten.push(textToken(state, child.content.slice(end)));
    else if (!end) rewritten.push(child);
  }
  return rewritten;
};

const citationNumbers = (value, references) => {
  const numbers = [];
  for (const part of value.slice(1, -1).toUpperCase().split(/\s*,\s*/)) {
    const range = part.trim().match(/^(S?)(\d+)\s*[–-]\s*(S?)(\d+)$/);
    if (!range) {
      numbers.push(part.trim());
      continue;
    }
    const [, prefix, start, endPrefix, end] = range;
    const first = Number(start);
    const last = Number(end);
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || (endPrefix && endPrefix !== prefix) || first > last || last - first >= references.size) return null;
    for (let number = first; number <= last; number += 1) numbers.push(`${prefix}${number}`);
  }
  return numbers.every((number) => references.has(number)) ? numbers : null;
};

export const installPaperReferences = (parser, markdownError) => {
  parser.core.ruler.after("paper_figure_rows", "paper_references", (state) => {
    const targets = new Set(state.tokens.map((token) => token.attrGet("id")).filter(Boolean));
    const references = new Set();
    const bibliography = new Set();
    const headings = new Set();
    let referenceLevel = 0;
    const addTarget = (token, kind, number) => {
      const id = `${kind}-${number.toLowerCase()}`;
      if (targets.has(id)) throw markdownError("markdownAnchor", { value: id });
      targets.add(id);
      token.attrSet("id", id);
    };

    for (let index = 0; index < state.tokens.length; index += 1) {
      const token = state.tokens[index];
      const next = state.tokens[index + 1];
      if (token.type === "heading_open") {
        const level = Number(token.tag.slice(1));
        if (level <= referenceLevel) referenceLevel = 0;
        if (/^(?:Supplementary )?References$/i.test(next.content.trim())) referenceLevel = level;
        headings.add(next);
      }
      if (referenceLevel && token.type === "inline") bibliography.add(token);
      if (token.type === "math_block") {
        const number = token.content.match(/\\tag\*?\{(S?\d+)\}/)?.[1];
        if (number) addTarget(token, "equation", number);
      }
      if (token.type !== "paragraph_open" || token.level !== 0 || next?.type !== "inline") continue;
      const table = token.tag === "p" && next.content.match(/^\*\*Table (S?\d+)\.\*\*(?:\s|$)/)?.[1];
      if (table) {
        addTarget(token, "table", table);
        token.attrJoin("class", "paper-table-caption");
        next.meta = { ...next.meta, captionLabel: `Table ${table}.` };
      }
      if (token.tag === "figcaption") {
        const number = next.content.match(/^\*\*Figure (S?\d+)\.\*\*/)?.[1];
        next.meta = { ...next.meta, captionLabel: `Figure ${number}.` };
      }
      const number = referenceLevel && token.tag === "p" && next.content.match(/^\[(S?\d+)\]\s+/)?.[1];
      if (number) {
        addTarget(token, "reference", number);
        references.add(number);
        token.attrSet("data-paper-reference", number);
        token.attrJoin("class", "paper-reference");
      }
    }

    for (const token of state.tokens) {
      if (token.type !== "inline" || bibliography.has(token) || headings.has(token)) continue;
      const captionLabel = token.meta?.captionLabel;
      token.children = rewriteText(state, token.children, objectReferences, (match) => {
        const kind = /^fig/i.test(match[1]) ? "figure" : /^tab/i.test(match[1]) ? "table" : "equation";
        const label = kind[0].toUpperCase() + kind.slice(1);
        const prefix = match[0].slice(0, match[0].length - match[2].length);
        const links = [];
        let end = 0;
        for (const numberMatch of match[2].matchAll(/\(?S?\d+\)?/gi)) {
          const number = numberMatch[0].replace(/[()]/g, "").toUpperCase();
          const id = `${kind}-${number.toLowerCase()}`;
          if (!targets.has(id)) throw markdownError("markdownReferenceTarget", { value: `${label} ${number}` });
          if (numberMatch.index > end) links.push(textToken(state, match[2].slice(end, numberMatch.index)));
          const opening = new state.Token("link_open", "a", 1);
          opening.attrSet("href", `#${id}`);
          opening.attrSet("class", "paper-crossref");
          opening.attrSet("data-paper-crossref", "");
          opening.attrSet("aria-label", `${label} ${number}`);
          links.push(opening, textToken(state, `${end === 0 ? prefix : ""}${numberMatch[0]}`), new state.Token("link_close", "a", -1));
          end = numberMatch.index + numberMatch[0].length;
        }
        return links;
      }, captionLabel);
      token.children = rewriteText(state, token.children, citations, (match) => {
        const numbers = citationNumbers(match[0], references);
        if (!numbers) return null;
        const opening = new state.Token("paper_citation_open", "button", 1);
        opening.attrSet("type", "button");
        opening.attrSet("class", "paper-citation");
        opening.attrSet("data-paper-citation", numbers.join(","));
        opening.attrSet("aria-label", `Show references ${match[0]}`);
        opening.attrSet("aria-haspopup", "dialog");
        opening.attrSet("aria-controls", "paper-reference-popover");
        opening.attrSet("aria-expanded", "false");
        opening.attrSet("disabled", "");
        return [opening, textToken(state, match[0]), new state.Token("paper_citation_close", "button", -1)];
      }, captionLabel);
    }
  });

  const renderMath = parser.renderer.rules.math_block;
  parser.renderer.rules.math_block = (tokens, index, options, env, renderer) => {
    const html = renderMath(tokens, index, options, env, renderer);
    const id = tokens[index].attrGet("id");
    return id ? html.replace('<span class="math-scroll"', `<span id="${id}" class="math-scroll"`) : html;
  };
};
