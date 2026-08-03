# Academic homepage

A bilingual academic homepage built with Vite and plain HTML, CSS, and JavaScript. Pages are pre-rendered at build time; client JavaScript handles language, appearance, and interaction.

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
- Store custom media under `public/content/` and reference paths relative to `public/`.
- The site routes are `/` and `/resources/`; resource categories use URL hashes.

Validate changes with:

```bash
npm run check
npm run build
```

## Deployment

Pushes to `main` are checked, built, and deployed to [GitHub Pages](https://nauyihsnehs.github.io/) by `.github/workflows/pages.yml`. Generated `dist/` files are never committed.

See `AGENTS.md` for architecture constraints and project handoff notes.
