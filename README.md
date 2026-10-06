# Academic homepage

An English-only academic homepage built with Vite and plain HTML, CSS, and JavaScript. Pages are pre-rendered at build time; client JavaScript handles appearance and interaction. The development-only content editor at `/admin/` has an independent English/Chinese interface.

## Local use

```bash
npm ci
npm run dev
```

Open the URL printed by Vite. The local content editor is available at `/admin/` and is not included in production builds.

The dev server uses `127.0.0.1:5173`. If Windows reports `EACCES`, inspect the current TCP exclusions:

```powershell
netsh interface ipv4 show excludedportrange protocol=tcp
```

Choose an unused port outside every listed range, then override it with `npm run dev -- --port <port>`. Exclusions can change: `4173` currently falls within `4101–4200`, while `5173` is currently outside the excluded ranges. Do not delete Windows port reservations.

## Content

- Edit `src/content.json` or use `/admin/`.
- Public content is English-only scalar or list data. The `/admin/` interface switches between English and Chinese, remembers the selection, and follows the browser language on first use.
- Manage reusable author profiles in `/admin/` → “Author Directory”; publications reference them by `authorId`.
- Store custom media under `public/content/` and reference paths relative to `public/`.
- The site routes are `/`, `/resources/`, and the publication project pages under `/papars/*`; resource categories use URL hashes.

### Markdown and formulas

Profile introductions, research and project descriptions, and resource introductions/descriptions support **bold**, *italic*, ~~strikethrough~~, links, inline code, and inline formulas written as `$...$` or `\(...\)`. Titles, author names, navigation, SEO metadata, and image alt text remain plain text. Display formulas belong in the paper body.

For one of the three existing paper project pages, create an English Markdown file such as `src/papers/stglight.md`, then set that publication's optional `bodyMarkdownPath` to the same repository-relative path. The admin's Publications editor manages this reference and has a project-page preview button; edit the file in your code editor and save both the file and any admin changes before previewing. An absent/empty reference or an empty file keeps the existing introduction and links. The three checked-in paper bodies transcribe the supplied manuscripts; Illumination Explorer and IllumiDiff include their supplementary material.

Paper bodies support paragraphs, headings starting at `##`, lists, quotes, tables, fenced/indented code, links, and images. Use `/content/...` image paths, with files stored in `public/content/`. A standalone image followed by `**Figure 1.**` (or `**Figure S1.**`) becomes a semantic figure with a text caption, intrinsic WebP dimensions, lazy loading, and a full-size image link. The contents list links main and supplementary sections through unique heading anchors. Relative Markdown links resolve from the site root, so `[Resources](resources/)` also works on a paper subpage. Use `$$...$$` or `\[...\]` for display formulas; multiline matrices and aligned expressions go inside those delimiters. Escape a literal dollar sign as `\$`; code spans and code blocks preserve formula syntax literally. Markdown files use ordinary single backslashes, while formulas typed directly in JSON require doubled backslashes.

Markdown and KaTeX HTML/MathML are generated during development and at build time. Formula CSS/fonts are bundled locally and included only on pages containing rendered formulas; no Markdown or formula parser is sent to public clients. Raw HTML is escaped, unsafe link protocols are disabled, and KaTeX runs with `trust: false`. Invalid formulas, missing/unsafe body paths, invalid headings, and missing local images fail content validation with a field/file location. Formula support is KaTeX's math syntax, without full `.tex` compilation, automatic equation numbering, cross-references, bibliography management, or code syntax highlighting.

Paper tables stay left-aligned and size to their contents; wide tables retain keyboard-accessible horizontal scrolling. Headers and cells use 14.5px text, a 1.45 line height, and `0.3rem 0.55rem` padding. Put a numbered caption such as `**Table S1.**` before its table; captions use 14.5px text, a 1.6 line height, and a `0.5rem` gap before the table. Keep all rows and data in Markdown, including long supplementary tables.

Validate changes with:

```bash
npm run check
npm run build
```

## Deployment

Pushes to `main` are checked, built, and deployed to [GitHub Pages](https://nauyihsnehs.github.io/) by `.github/workflows/pages.yml`. Generated `dist/` files are never committed.

## Temporary maintenance page

Set `MAINTENANCE_MODE` in `vite.config.js` to `true` and push that change separately. After the Pages deployment completes, `/` and `/resources/` show only `Hello World`. Keep the switch enabled while updating content, then set it back to `false` and push the final change. Run `npm run check`, `npm run build`, and `git diff --check` before each push.

See `AGENTS.md` for architecture constraints and project handoff notes.
