# Project handoff

## Current architecture

- Vite project using plain HTML, CSS, and JavaScript; avoid adding a framework without a concrete need.
- `src/content.json` is the canonical source for English-only content, SEO, display defaults, section order, resource views, and media references. The development-only admin interface has its own bilingual UI.
- `src/render.js` pre-renders English HTML at build time. `src/app.js` only handles appearance and interaction, so the built page must remain readable without JavaScript.
- Production has two HTML entries: `/` and `/resources/`. Resource categories are hash views on the latter.
- `/admin/` and `/__admin/*` exist only in Vite development through `scripts/admin-server.js`; they must never become production inputs.
- Custom media belongs under `public/content/`. Content paths are relative to `public/`, for example `content/profile/photo.webp`.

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
- The local admin uses explicit saving, validates before an atomic write, and stores uploaded JPEG/PNG/WebP images as compressed WebP files in `public/content/uploads/`.
- Replacing a media reference does not delete the old file automatically.

## UI and interaction constraints

- Keep the established minimal visual language: full-bleed content images, few neutral 1px separators, no decorative left highlight bars, and visible keyboard focus.
- Preserve the English-only public site, theme, light/dark, responsive, reduced-motion, keyboard, and ARIA behavior. The admin UI remains bilingual.
- Research Areas currently uses a three-card carousel with layered View Transitions (`shell`, `media`, `title`, `details`) and a non-View-Transition fallback. Transition names must remain unique among visible nodes; loop clones stay inert and hidden from accessibility APIs.
- Do not regress to the older scroll-snap implementation or whole-card cross-fade; those caused unstable dots, clone flashes, afterimages, and a visible blank interval.
- Contact icons referenced by CSS masks resolve from `/icons/...`; `/assets/icons/...` is wrong in the deployed site.

## Deployment

- Repository: `nauyihsnehs/nauyihsnehs.github.io`; production: `https://nauyihsnehs.github.io/`.
- Source lives on `main`. GitHub Actions (`.github/workflows/pages.yml`, Node 22) checks and builds `dist/`, then deploys the artifact to Pages.
- Never commit `dist/` or create a separate deployment commit. Never force-push routine updates.
- Before pushing, confirm a fast-forward update and run the relevant checks. After pushing, verify the workflow for the exact commit and the production page.
- Git pushes may work while the local `gh` token is stale; re-authenticate with `gh auth login` when GitHub CLI operations fail.
- The GitHub plugin is available independently of the local `gh` CLI; when direct repository lookup fails, search for the repository first and use its returned repository ID for subsequent verification.

## Known environment issue and remaining content

- The current dev script binds `127.0.0.1` and normally uses port `5173`. On Windows, Hyper-V/WSL may reserve `5141-5240`, causing `EACCES`. Use `npm run dev -- --port 4173 --strictPort`; do not delete system-reserved port ranges.
- WSL virtual-disk compaction was not the cause of that port failure.
- Much of the profile, publications, projects, QR media, and `/resources/` entries remains deliberate placeholder content. Replace it through the local admin or `src/content.json` without presenting drafts as real data.
- The final layered Research animation passed static/build checks, but its last visual iteration still benefits from manual browser review when animation work resumes.
