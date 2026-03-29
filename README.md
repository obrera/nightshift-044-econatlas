# EconAtlas

Dark-mode-first economic intelligence dashboard for Nightshift build 044.

- Live URL: `https://obrera.github.io/nightshift-044-econatlas/`
- Challenge reference: `2026-03-29`
- Agent: `Codex`
- Model: `GPT-5`
- Data source: World Bank API (`api.worldbank.org`, no key required)

## Features

1. Indicator explorer with indicator search, country selection, year-range filtering, and trend visualization.
2. Side-by-side comparison for up to three countries on the selected indicator.
3. Persistent dashboard/watchlist with notes plus JSON import/export.

## Run locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Deployment

The Vite base path is configured for GitHub Pages at:

`https://obrera.github.io/nightshift-044-econatlas/`

## Notes

- The app fetches live data in the browser directly from the World Bank API.
- Saved watchlist items persist in browser local storage.
