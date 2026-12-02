# Solitaire — Daily Draw 3

A dependency-free, Wordle-inspired **Klondike (Draw 3)** Solitaire game that runs directly in the browser with no build step or external packages.

## Features
- **Daily Seeded Deal:** Everyone gets the same deterministic shuffle each day (`YYYY-MM-DD` local date via FNV-1a + Mulberry32).
- **Klondike (Draw 3):** Unlimited stock recycles, alternating-color descending tableau, Kings-only empty columns, and Ace-to-King suit foundations.
- **Controls:** Drag-and-drop, click-to-select + click-to-move, double-click auto-move, Undo, Restart Daily Deal, and Auto-Complete once all tableau cards are face-up.
- **Wordle-Style Stats & Sharing:** Tracks games played, win %, current/max streaks in `localStorage`, and generates a copyable emoji progress summary.
- **Mobile & PWA Support:** Unified touch/mouse Pointer Events drag-and-drop, responsive landscape layout, and installable as a full-screen home-screen app (`manifest.webmanifest` + `sw.js`).
- **Abstracted Card Art & Themes:** Light/dark mode plus swappable card themes (`minimal` and `classic`).

## Project Structure
- `index.html` — Page layout, HUD, board slots, and Help/Stats modals.
- `style.css` — Minimalist theme tokens and card styling variables.
- `game.js` — Pure game engine (daily RNG, rules, undo, auto-complete, share formatter).
- `cardRenderer.js` — Abstracted card DOM/art renderer (`SUIT_ART`, `COURT_EMBLEMS`, `THEMES`).
- `app.js` — UI bindings, drag-and-drop, timer, and `localStorage` persistence.
- `game.test.js` — Dependency-free Node.js unit tests for the game engine.

## Running Locally
Open `index.html` directly in any modern browser, or serve the directory with a static HTTP server (required for PWA "Add to Home Screen" and Service Worker caching):

```bash
python3 -m http.server 8080
```

## Installing on Mobile (Home Screen App)
1. Open the deployed GitHub Pages URL (or local HTTP/HTTPS server) in Safari (iOS) or Chrome (Android).
2. Tap **Share → Add to Home Screen** (iOS) or **⋮ → Install app / Add to Home screen** (Android).
3. Launch from the home-screen icon for a browser-free full-screen experience in portrait or landscape.

## Running Tests
Requires Node.js:

```bash
node game.test.js
```

## Customizing Card Art
Card rendering and visual styling are isolated from the game logic:
- Edit `SUIT_ART`, `COURT_EMBLEMS`, or `THEMES` in `cardRenderer.js` to change card markup, icons, or add new card-art presets.
- Edit the `--card-*` CSS custom properties in `style.css` (and `[data-card-theme="..."]` blocks) to adjust colors, typography, borders, and card-back patterns.

## Deploying to GitHub Pages
A GitHub Actions workflow is included at `.github/workflows/deploy.yml`.

1. Push this repository to GitHub with `main` as your default branch.
2. In your GitHub repository, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Every push to `main` (or manual run via **Actions → Deploy to GitHub Pages → Run workflow**) will run `node game.test.js` and publish the static site.

