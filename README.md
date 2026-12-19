# Xmas Cookies

[![CI](https://github.com/Simiacryptus/xmas-cookies/actions/workflows/ci.yml/badge.svg)](https://github.com/Simiacryptus/xmas-cookies/actions/workflows/ci.yml)
[![Play on GitHub Pages](https://img.shields.io/badge/Play-GitHub%20Pages-brightgreen)](https://simiacryptus.github.io/xmas-cookies/)
[![Cognotik Games](https://img.shields.io/badge/Arcade-Cognotik%20Games-blue)](https://games.cognotik.com/games/xmas-cookies/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

> **Scoop glossy marshmallow-coated cornflakes onto waxed paper, sculpt wreaths, trees, or letters with your fingers, and decorate them with cinnamon red hots, M&M's, sprinkles, and piped icing.**

![Xmas Cookies screenshot](demo/series/01-classic-wreath/screenshots/03-03-red-hots-and-bow.webp)

## Play Online

- **Play this repo (GitHub Pages):** https://simiacryptus.github.io/xmas-cookies/
- **Play in the arcade:** https://games.cognotik.com/games/xmas-cookies/
- **Player guide & game overview:** See [`COGNOTIK.md`](COGNOTIK.md).

## Quick Start (Local Development)

Requires **Node.js 20+** ([download here](https://nodejs.org/)).

```bash
git clone https://github.com/Simiacryptus/xmas-cookies.git
cd xmas-cookies
./setup
./serve
```

Open **http://localhost:8080** in your browser.
_(On Windows PowerShell/CMD, run `npm run setup` and `npm run serve`.)_

## Fork & Make It Yours

This repo is designed to be forked, customized, and self-hosted for free on GitHub Pages:

1. Click **Fork** at the top right of this repository.
2. In your fork, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push any change to `main` — your live playable version will automatically deploy to `https://<your-username>.github.io/xmas-cookies/`!

### Easy First Tweaks (5-Minute Experiments)

- **Change the kitchen & UI themes:** Edit `theme.themecad.js` and run `npm run solve:theme`.
- **Add new holiday candies or icing colors:** Edit `src/core/candies.js` and `src/core/palette.js`.
- **Create new Holiday Orders or tracing stencils:** Add custom cookie challenges in `src/core/orders.js` or under-paper guides in `src/core/stencils.js`.
- **Tune cornflake brushwork & finger sculpting:** Experiment with `src/core/flakeGeometry.js` and `src/core/sculpt.js` (and verify with `./test`).

## Project Map

```text
├── index.html          # Main studio page & modals (Kitchen Prep, Recipe, Cookie Tin, Share)
├── styles/main.css     # Studio layout & controls styling
├── src/
│   ├── main.js         # App wiring, pointer tools, undo/redo, persistence
│   ├── core/           # Pure cookie model, candies, stencils, orders, sculpt, serializer
│   ├── render/         # Waxed-paper tray canvas, FX, prep animations, PNG export
│   ├── ui/             # Modal dialogs & interactive Kitchen Prep flow
│   ├── audio/          # Web Audio kitchen SFX & site-wide mute sync
│   ├── themeSync.js    # ThemeCAD & site-wide theme synchronization
│   └── urlSettings.js  # Linkable URL settings & Classic Mode toggle
├── tests/              # Fast Node unit tests (run with ./test)
├── e2e/                # Playwright browser tests & demo scripts
├── theme.themecad.js   # ThemeCAD color palette definitions
├── COGNOTIK.md         # Player-facing arcade description
├── setup / serve / build / test / check  # Standard lifecycle scripts
└── .github/workflows/  # CI validation & GitHub Pages auto-deploy
```

## Scripts

| Command   | Windows / npm         | What it does                                             |
| :-------- | :-------------------- | :------------------------------------------------------- |
| `./setup` | `npm run setup`       | Checks Node version and installs dev dependencies        |
| `./serve` | `npm run serve`       | Starts local dev server at `http://localhost:8080`       |
| `./test`  | `npm test`            | Runs fast unit tests (`./test --coverage` for coverage)  |
| `./build` | `npm run build`       | Builds standalone static bundle in `dist/`               |
| `./check` | `npm run check`       | Runs format, lint, theme check, tests, and build         |
| —         | `npm run solve:theme` | Validates ThemeCAD palettes and regenerates color tokens |

## Contributing & License

Ideas, bug reports, new cookie stencils, and pull requests are all welcome! See [`CONTRIBUTING.md`](CONTRIBUTING.md) for a beginner-friendly walkthrough.

Licensed under the [Apache License 2.0](LICENSE).
