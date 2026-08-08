# Academic homepage

An English-only academic homepage built with Vite and plain HTML, CSS, and JavaScript. Pages are pre-rendered at build time; client JavaScript handles appearance and interaction. The development-only content editor at `/admin/` has an independent English/Chinese interface.

## Local use

```bash
npm ci
npm run dev
```

Open the URL printed by Vite. The local content editor is available at `/admin/` and is not included in production builds.

If Windows rejects port `5173` with `EACCES`, use:

```bash
npm run dev -- --port 4173 --strictPort
```

## Content

- Edit `src/content.json` or use `/admin/`.
- Public content is English-only scalar or list data. The `/admin/` interface switches between English and Chinese, remembers the selection, and follows the browser language on first use.
- Manage reusable author profiles in `/admin/` → “Author Directory”; publications reference them by `authorId`.
- Store custom media under `public/content/` and reference paths relative to `public/`.
- The site routes are `/`, `/resources/`, and the publication project pages under `/papars/*`; resource categories use URL hashes.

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
