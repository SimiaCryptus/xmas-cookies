# Contributing to Xmas Cookies

Thanks for your interest in contributing! Whether you are fixing a bug, adding a new holiday candy, designing a tracing stencil, or sharing a kitchen idea, you are welcome here.

Non-coders opening GitHub Issues with cookie ideas, candy suggestions, or bug reports are just as welcome as pull requests.

## Quick Contributor Workflow

1. **Fork** this repository on GitHub.
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/<your-username>/xmas-cookies.git
   cd xmas-cookies
   ```
3. **Bootstrap dependencies:**
   ```bash
   ./setup
   ```
4. **Create a feature branch:**
   ```bash
   git checkout -b my-tweak
   ```
5. **Run the local dev server** and test your changes in the browser:
   ```bash
   ./serve
   ```
6. **Run the full quality gate** before committing:
   ```bash
   ./check
   ```
7. **Commit, push, and open a Pull Request** against `main`.

## Documentation Guidelines

- **`COGNOTIK.md`** is the player-facing arcade overview displayed on `games.cognotik.com`. When updating it for new features, keep the tone warm, plain-spoken, and completely free of developer jargon.
- **`README.md`** is for GitHub visitors and developers. Update the Project Map or Easy First Tweaks if you add new modules or configuration knobs.

## Code Style & Testing

- Formatting is enforced with Prettier (`.prettierrc.json`) and linting with ESLint (`eslint.config.js`).
- Unit tests run with Node's built-in test runner (`./test`). Add or update tests under `tests/` whenever you change `src/core/` logic.
