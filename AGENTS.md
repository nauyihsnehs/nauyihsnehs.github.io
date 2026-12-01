# Project handoff

## Current architecture

- Vite project using plain HTML, CSS, and JavaScript; avoid adding a framework without a concrete need.
- `src/content.json` is the canonical source for English-only content, SEO, display defaults, section order, resource views, and media references. The development-only admin interface has its own bilingual UI.
- `src/render.js` pre-renders English HTML at build time. `src/app.js` only handles appearance and interaction, so the built page must remain readable without JavaScript.
- Production entries are `/`, `/resources/`, and three publication project pages under `/papars/*`. Resource categories are hash views when JavaScript is available; otherwise all enabled categories remain readable.
- `/admin/` and `/__admin/*` exist only in Vite development through `scripts/admin-server.js`; they must never become production inputs.
- Custom media belongs under `public/content/`. Content paths are relative to `public/`, for example `content/profile/photo.webp`.
- Introductory/description fields use inline Markdown; optional publication `bodyMarkdownPath` references point to independent English `.md` files directly under `src/papers/`. Metadata, titles, and author names remain plain text.
- `src/markdown.js` renders Markdown and KaTeX HTML/MathML on the development/build side. Formula CSS/fonts are local and included only on pages with formulas; public client scripts must not import the parser. Paper Markdown starts headings at `##` and uses `/content/...` images.

## Development and checks

```bash
npm ci
npm run dev
npm run check
npm run build
```

- Follow the repository policy of static analysis only unless the user explicitly requests other testing.
- `npm run check` runs ESLint and content validation. Also run `git diff --check` before handoff.
- Do not read or commit ignored `node_modules/` or `dist/`.
- Preserve unrelated worktree changes and stage explicit paths only.

## Content invariants

- Content values are English scalars or arrays; list records have stable unique IDs.
- The homepage `resources` items and `resourcePage.views` must have the same IDs, order, and enabled state. The admin editor synchronizes them and validation enforces them.
- Run `npm run content:check` after direct content or media edits.
- Content validation also checks referenced Markdown files, local body images, and formula syntax. Edit paper bodies in a code editor; the admin only saves their file references and previews saved project pages.
- The local admin uses explicit saving, validates before an atomic write, and stores uploaded JPEG/PNG/WebP images as compressed WebP files in `public/content/uploads/`.
- Replacing a media reference does not delete the old file automatically.

## UI and interaction constraints

- Keep the established minimal visual language: full-bleed content images, few neutral 1px separators, no decorative left highlight bars, and visible keyboard focus.
- Preserve the English-only public site, light/dark, responsive, reduced-motion, keyboard, and ARIA behavior. The public site uses one Claude palette with Spotify-style rounded shapes and capsules; its bottom-right icon button cycles system/light/dark without a settings panel or tooltip. The admin UI remains bilingual.
- Research Areas uses a three-column static grid with image/description reveals on hover or focus. At widths up to 720px it becomes a single column with visible descriptions and hidden images. There is no carousel or View Transition implementation.
- Keep motion user-triggered and subtle: 0.97 button presses (130ms), 2px Research/resource-link lifts and directional arrows/underlines (180ms), and 4px contact panel entrances (220ms). Movement values are enabled only for `prefers-reduced-motion: no-preference`; hover motion requires a fine hover pointer.
- Preserve keyboard/touch feedback and structural positioning. Publication, project, education, and resource-entry rows remain stationary. Preserve posters until alternate media is ready, cancel dismissed media activations, and stop playback when the page is hidden.
- `src/appearance.js` supplies shared appearance logic for the generated early script and client controls; configured choices and defaults come from `src/content.json`.
- Contact icons referenced by CSS masks resolve from `/icons/...`; `/assets/icons/...` is wrong in the deployed site.

## Deployment

- Repository: `nauyihsnehs/nauyihsnehs.github.io`; production: `https://nauyihsnehs.github.io/`.
- Source lives on `main`. GitHub Actions (`.github/workflows/pages.yml`, Node 22) checks and builds `dist/`, then deploys the artifact to Pages.
- Never commit `dist/` or create a separate deployment commit. Never force-push routine updates.
- Before pushing, confirm a fast-forward update and run the relevant checks. After pushing, verify the workflow for the exact commit and the production page.
- Git pushes may work while the local `gh` token is stale; re-authenticate with `gh auth login` when GitHub CLI operations fail.
- The GitHub plugin is available independently of the local `gh` CLI; when direct repository lookup fails, search for the repository first and use its returned repository ID for subsequent verification.

## Known environment issue and remaining content

- The dev script binds `127.0.0.1:5173` with `--strictPort`. Windows TCP exclusions can change: on 2026-09-05, `4173` was excluded by `4101-4200`, while `5173` was neither excluded nor in use. For `EACCES`, inspect `netsh interface ipv4 show excludedportrange protocol=tcp` and choose an unused, non-excluded port using `npm run dev -- --port <port>`; do not delete system-reserved port ranges.
- WSL virtual-disk compaction was not the cause of that port failure.
- Much of the profile, publications, projects, QR media, and `/resources/` entries remains deliberate placeholder content. Replace it through the local admin or `src/content.json` without presenting drafts as real data.
- The production build was checked in desktop Chrome and Chrome mobile touch emulation across all five public pages. The checks covered layout, icons, keyboard navigation, and paper figures and references. An isolated admin copy was also verified with real saves, reloads, and overlapping image selections.
