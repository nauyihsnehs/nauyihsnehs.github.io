import { escapeHtml } from "./html.js";
import { projectFigures } from "./markdown.js";

// Keep hyphenated terms together without changing the title when copied.
export const titleText = (title) => title.split(/(\s+)/).map((word) =>
  word.includes("-") ? `<span class="title-term">${escapeHtml(word)}</span>` : escapeHtml(word),
).join("");

export const projectTitle = (title) => {
  const split = title.indexOf(": ");
  if (split <= 0) return titleText(title);
  return `<span class="gallery-name">${titleText(title.slice(0, split))}</span><span class="visually-hidden">: </span><span class="gallery-subtitle">${titleText(title.slice(split + 2))}</span>`;
};

const figureLabel = (number) => `Fig. ${number.replace(/\d+$/, (digits) => digits.padStart(2, "0"))}`;

const renderFigure = (selection, image, paper, hero = false) => {
  const { figure, title, caption } = selection;
  const { width, height, alt } = image;
  const src = escapeHtml(image.src);
  const dimensions = width && height ? ` width="${width}" height="${height}"` : "";
  const loading = hero ? 'fetchpriority="high"' : 'loading="lazy"';
  const layout = width / height < 1.85 ? " gallery-figure-aside" : "";
  return `<figure class="gallery-figure${layout}">
    <a class="gallery-image" href="${src}">
      <span class="visually-hidden">Open full-size figure ${escapeHtml(figure)}. </span>
      <img src="${src}" alt="${escapeHtml(alt)}"${dimensions} ${loading} decoding="async" />
    </a>
    <figcaption>
      <a class="gallery-number" href="${paper}#figure-${escapeHtml(figure.toLowerCase())}"
        aria-label="Figure ${escapeHtml(figure)} in the full paper">${escapeHtml(figureLabel(figure))}</a>
      <div>
        ${title ? `<h3>${escapeHtml(title)}</h3>` : ""}
        <p>${escapeHtml(caption)}</p>
      </div>
    </figcaption>
  </figure>`;
};

export const renderGallery = (project, source, onImage, paper, fallback) => {
  if (!project) return `<p class="gallery-intro">${escapeHtml(fallback)}</p>`;
  const { overview, hero, method, results } = project;
  const intro = `<section class="gallery-overview">
    <h2>Overview</h2>
    <p>${escapeHtml(overview)}</p>
  </section>`;
  if (!source.trim()) return intro;

  const figures = projectFigures(source, [hero, method, ...results], onImage);
  const render = (selection) =>
    renderFigure(selection, figures.get(selection.figure), paper, selection === hero);
  return `${render(hero)}
    ${intro}
    <section class="gallery-method">
      <h2>Method</h2>
      ${render(method)}
    </section>
    ${results.length ? `<section class="gallery-results">
      <h2>Selected Results</h2>
      ${results.map(render).join("")}
    </section>` : ""}`;
};

const texEscapes = {
  "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}",
};
const escapeTex = (value) =>
  value.replace(/[\\{}%&#_$^~]/g, (char) => texEscapes[char] ?? `\\${char}`);

const bibtex = (item, directory) => {
  const fields = {
    author: item.authors.map(({ authorId }) => escapeTex(directory.get(authorId).name)).join(" and "),
    title: `{${escapeTex(item.title)}}`,
    journal: escapeTex(item.venue),
    year: escapeTex(item.year),
  };
  const issue = item.note.match(/^(\d+)\((\d+)\):\s*(\d+)\s*[-–]\s*(\d+)$/);
  if (issue) {
    const [, volume, number, first, last] = issue;
    Object.assign(fields, { volume, number, pages: `${first}--${last}` });
  } else if (item.note) {
    fields.note = escapeTex(item.note);
  }
  const paper = item.links.find(({ id }) => id === "paper");
  const doi = paper?.href.match(/^https?:\/\/(?:dx\.)?doi\.org\/(10\.\d+\/[^?#\s]+)/i);
  if (doi) fields.doi = escapeTex(doi[1]);
  const lines = Object.entries(fields).map(([name, value]) => `  ${name.padEnd(7)} = {${value}}`);
  return `@article{${item.id},\n${lines.join(",\n")}\n}`;
};

export const renderCitation = (item, directory) => `<section class="gallery-citation" id="citation">
  <div class="citation-heading">
    <h2>Citation</h2>
    <button type="button" data-copy-bibtex hidden>Copy BibTeX</button>
  </div>
  <p role="status" class="visually-hidden" data-copy-status></p>
  <pre><code data-bibtex>${escapeHtml(bibtex(item, directory))}</code></pre>
</section>`;
