# Academic homepage

An English-only academic homepage built with Vite and plain HTML, CSS, and JavaScript. Pages are pre-rendered at build time; client JavaScript handles appearance and interaction. The development-only content editor at `/admin/` has an independent English/Chinese interface.

## Local use

```bash
npm ci
npm run dev
```

Open the URL printed by Vite to preview the full site. The local content editor at `/admin/` is available in development only. Saving content refreshes open public pages. Saving a manuscript refreshes both its project page and its HTML reader, leaving the editor open.

The dev server uses `127.0.0.1:5173`. If Windows reports `EACCES`, inspect the current TCP exclusions:

```powershell
netsh interface ipv4 show excludedportrange protocol=tcp
```

Choose an unused port outside every listed range, then override it with `npm run dev -- --port <port>`. Exclusions can change: `4173` currently falls within `4101–4200`, while `5173` is currently outside the excluded ranges. Do not delete Windows port reservations.

## Content

- Edit `src/content.json` or use `/admin/`.
- The editor saves on request. If another tab or an external editor has changed the file, saving stops and the current draft stays in memory. Copy your changes before reloading to reconcile the two versions.
- Public content is English-only scalar or list data. The `/admin/` interface switches between English and Chinese, remembers the selection, and follows the browser language on first use.
- Manage reusable author profiles in `/admin/` → “Author Directory”; publications reference them by `authorId`.
- Store custom media under `public/content/` and reference paths relative to `public/`.
- The site has a homepage at `/`, resource categories at `/resources/#…`, the WHUPano gallery at `/whupano/`, and three pairs of publication pages under `/papars/`.
- Local content links can target a public page or a file under `public/`. The link keeps its query and fragment, so `/resources/#datasets` opens a category directly. Resource category IDs must be unique and cannot use `app`, `main`, or `skip-link`.

### WHUPano

Edit `whupanoPage` in `src/content.json` to update the gallery title, contact address, capture details and manifest path. Keep `manifest.json` and its matching `erp/` and `balls/` previews together under `public/content/whupano/`. Each image path is relative to the manifest and must match the filename case.

Vite uses `whupano/index.html` as the entry point. `src/whupano-page.js` renders the scene counts and a preview at build time. `src/whupano.js` handles browsing, search and touch gestures. `src/whupano.css` uses the shared site palette. The original package, including its notes and preparation script, is kept locally in `WHUPano-v15-GitHub-Pages.zip` at the repository root.

### Publication pages

Use the project URL for a publication's title and Project link. The three slugs are `illumination-explorer`, `stglight` and `illumidiff`.

| URL | Contents |
| --- | --- |
| `/papars/<slug>/` | Project overview, selected figures, publication links and BibTeX |
| `/papars/<slug>/paper/` | HTML manuscript with navigation, citations, equations and print styles |

On the project page, **Paper** opens the publisher and **paper (html)** opens the reader in the same tab. A gallery image links to the original file. Its figure number links to that figure in the reader. With JavaScript, old article fragments such as `/papars/stglight/#figure-11` forward to the corresponding reader anchor.

In **Publications**, expand **Project page** to edit the overview, lead figure, method and selected results. The gallery uses numbered figures from the saved manuscript. Its captions are independent of the full paper and the homepage teaser. Save both the file and your editor changes before using the two preview buttons.

The project page generates BibTeX from the publication and author directory. Keep the publisher DOI URL on the link with ID `paper`. A note like `44(6): 1–14` supplies volume, issue and pages. Other notes, including `Early Access`, remain notes. The citation is selectable without clipboard access or JavaScript.

### Markdown and formulas

Profile introductions, research and project descriptions, and resource introductions/descriptions support **bold**, *italic*, ~~strikethrough~~, links, inline code, and inline formulas written as `$...$` or `\(...\)`. Titles, author names, navigation, SEO metadata, and image alt text remain plain text. Display formulas belong in the paper body.

Edit an English manuscript such as `src/papers/stglight.md` in your code editor. Set the publication's optional `bodyMarkdownPath` to its repository-relative path. An empty reference or file hides the gallery figures and reader link while retaining the overview and other resources. Illumination Explorer and IllumiDiff include their supplementary material.

Paper bodies support paragraphs, headings starting at `##`, lists, quotes, tables, fenced/indented code, links, and images. Use `/content/...` image paths, with files stored in `public/content/`. A standalone image followed by `**Figure 1.**` (or `**Figure S1.**`) becomes a semantic figure with a text caption, intrinsic WebP dimensions, lazy loading, and a full-size image link. The contents list links main and supplementary sections through unique heading anchors. Relative Markdown links resolve from the site root, so `[Resources](resources/)` also works on a paper subpage. Use `$$...$$` or `\[...\]` for display formulas; multiline matrices and aligned expressions go inside those delimiters. Escape a literal dollar sign as `\$`; code spans and code blocks preserve formula syntax literally. Markdown files use ordinary single backslashes, while formulas typed directly in JSON require doubled backslashes.

Markdown and KaTeX HTML/MathML are generated during development and at build time. The public site uses pre-rendered formulas and loads local formula CSS and fonts on pages that contain them. Invalid formulas, unsafe or missing body paths, invalid headings, and missing local images fail content validation with a field or file location. Use numbered captions and explicit equation tags for linked figure, table, and equation references. Numbered bibliography entries support inline citations. See the [paper authoring guide](src/papers/README.md) for the required syntax.

Paper tables stay left-aligned and size to their contents. Wide tables, display formulas, and code blocks scroll horizontally within the article. Put a numbered caption such as `**Table S1.**` before its table. Keep all rows and data in Markdown, including long supplementary tables.

Validate changes with:

```bash
npm run check
npm run build
```

## Deployment

Pushes to `main` are checked, built, and deployed to [GitHub Pages](https://nauyihsnehs.github.io/) by `.github/workflows/pages.yml`. Generated `dist/` files are never committed.

## Temporary maintenance page

When `MAINTENANCE_MODE` in `vite.config.js` is `true`, the production homepage redirects to `/whupano/` immediately, even without JavaScript. The resources and publication pages still show `Hello World`. The redirect and maintenance pages use `noindex`. The `availableDuringMaintenance` flag in `src/publication-pages.js` keeps the gallery public.

Use `npm run dev` to preview the full site and edit content during maintenance. Set the switch to `false` to restore the full site without the redirect. Run `npm run check`, `npm run build`, and `git diff --check` before a deployment push.

See `AGENTS.md` for architecture constraints and project handoff notes.
