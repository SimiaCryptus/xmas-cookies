# Christmas Cornflake Cookies — Implementation Plan

Companion to [`idea.md`](./idea.md). **Xmas Cookies** is an interactive, tactile cornflake cookie–building and drawing game for the browser. Players mix marshmallow-coated cornflakes, sculpt wreaths (or trees, letters, snowmen, and freehand shapes) on a waxed-paper baking sheet, and decorate them with red hots, M&M's, sprinkles, peppermints, and icing.

> **Note on location:** Currently drafted under `games/3d-checkers/xmas-cookies/`; the architecture below is completely self-contained and standalone-safe so it can be developed here or promoted directly to `games/xmas-cookies/` as a top-level Cognotik game.

---

## 1. Vision & Core Pillars

1. **Tactile Cornflake Drawing (Not Flat MS Paint):** Every brush stroke deposits clusters of crinkled, overlapping procedural cornflakes coated in glossy tinted marshmallow glaze. Drawing feels like scooping and pressing sticky cereal onto waxed paper.
2. **Sculpt Anything — Wreaths, Trees, Letters & More:** Start with classic holiday wreaths or go completely freehand. A **"Greased Fingers" Sculpt tool** lets players poke holes into mounds, pinch tree tips, and nudge warm dough before it sets, with optional faint under-paper stencils for guidance.
3. **Rich Candy & Topping Tray:** Single-tap precision for classic 3-berry cinnamon red hot clusters, plus drag-scatter brushes for M&M's, jimmies, sugar pearls, gumdrops, peppermint swirls, mini marshmallows, and piped icing bows.
4. **Playable Recipe Flow + Real Recipe Card:** Players jump straight onto the baking tray by default, with an optional **Kitchen Prep Mode** that turns the real recipe from `idea.md` (waxed paper → microwave butter & marshmallows → tint & fold cornflakes → cool & set) into quick, satisfying mini-interactions — plus a readable real-world recipe card.
5. **Cozy Sharing & Cognotik Integration:** Zero-build HTML5 + ES6 modules, ThemeCAD 8-theme/14-token UI alignment, procedural Tartlet kitchen audio, PNG postcard export, and compact URL-hash sharing.

---

## 2. Gameplay Loop & Modes

### 2.1 Default Experience: Free Bake Studio
On launch, the player sees a top-down aluminum baking sheet lined with crinkly waxed paper, a compact tool dock (Scoop/Draw, Greased Fingers Sculpt, Candy Tray, Icing Pipe, Scrape/Erase), and a quick swatch strip for marshmallow food-coloring tints.

1. **Scoop & Draw:** Drag on the waxed paper to lay down marshmallow-coated cornflake clusters. Adjust brush size from fine lettering (`S`) to classic tablespoon blobs (`M`/`L`).
2. **Shape ("Lightly Greased Fingers"):** Switch to the Nudge/Pinch tool to push dough outward (turning a blob into a wreath ring), pull out pine branches, or tidy edges.
3. **Decorate:** Tap to place individual candies (red hots, M&M's, peppermints, gumdrops, mini marshmallows) or drag to scatter sprinkles and nonpareils. Use the Icing Pipe to draw ribbons, bows, or names.
4. **Cool & Set (15 min fast-forward):** Press **Cool & Set** to watch the glossy warm marshmallow firm up with a subtle crystalline sheen and lock candies into place. From the finished tray view, players can **Save to Cookie Tin**, **Export PNG**, **Copy Share Link**, or **Bake Another Tray**.

### 2.2 Optional Mode: Interactive Recipe Prep
A quick, replayable 4-step kitchen sequence directly adapted from `idea.md`:

| Step | Recipe Action | Player Interaction | Gameplay Carryover |
| :--- | :--- | :--- | :--- |
| **1. Prep Tray** | Line baking tray with waxed paper | Drag to unroll & smooth waxed paper across the pan | Sets the tray surface |
| **2. Melt & Stir** | ½ cup butter + 4 cups mini marshmallows, microwave 2 min + stir + 2 min | Tap microwave start, swirl spatula in bowl as marshmallows puff and melt | Sets glaze smoothness & gloss |
| **3. Tint & Coat** | Green food coloring, ½ tsp almond & vanilla extract, 4 cups cornflakes | Squeeze dye drops (classic green or custom mix) + extracts, fold in cornflakes | Carries the exact mixed marshmallow color into the Studio |
| **4. Shape & Decorate** | Drop by tablespoonfuls, shape wreaths, add 3 red hots | Transitions seamlessly into the baking-sheet Studio | Ready to sculpt & decorate |

### 2.3 Optional Mode: Holiday Orders (Light Challenge)
A cozy, low-stress challenge mode for players who want prompts:
- Displays a festive order ticket (e.g., *"Classic Wreath + 3 Red Hots"*, *"Pine Tree with M&M Ornaments & Star"*, *"Monogram Cookie with Peppermint Border"*).
- Softly evaluates shape coverage against the hidden stencil + candy checklist and awards 1–3 festive stars with encouraging bakery notes. Never punitive; players can always keep tweaking.

### 2.4 Real Recipe Card Modal
A clean, accessible modal presenting the full ingredients list and step-by-step directions from `idea.md` so players can make real cornflake wreaths at home.

---

## 3. Core Mechanics & Procedural Rendering

### 3.1 Cornflake & Marshmallow Model (`src/core/cookieModel.js`)
Instead of storing raw raster pixels, the tray is stored as a **structured, undoable, shareable scene graph** of dough blobs/strokes and toppings:

- **Cornflake Cluster (`FlakeNode`):** `{ id, x, y, radius, tintId, seed, height, warm }`
  - Each node deterministically expands (via seeded `mulberry32`) into 8–16 overlapping irregular cornflake polygons (`6–9` vertices with crinkled edges, slight fold crease, and randomized rotation).
  - Adjacent nodes visually merge via a soft marshmallow glaze under-layer so continuous strokes look cohesively bound together rather than disconnected stamps.
- **Greased-Fingers Sculpting (`src/core/sculpt.js`):**
  - **Push / Hollow:** Applies a smooth radial displacement field to nearby `FlakeNode` positions (and gently shifts any attached candies along with the dough). Poking the center of a round mound naturally opens a crisp wreath hole.
  - **Pinch / Taper:** Pulls nodes slightly inward toward the cursor path to form tree tips, star points, or tidy letter strokes.
- **Icing Ribbons (`IcingStroke`):** Smooth Catmull-Rom / quadratic polyline paths `{ points[], color, width }` rendered with a glossy piped highlight and subtle drop shadow.

### 3.2 Candy & Topping System (`src/core/candies.js`)
Each topping is an explicit entity `{ id, type, x, y, angle, scale, colorVariant, z }` so it can be nudged, undone, erased individually, or serialized cleanly:

| Candy ID | Visual Style | Placement Behavior |
| :--- | :--- | :--- |
| **`redhot`** | Translucent ruby cinnamon disc with bright specular dot | Single-tap precision (great for 3-berry holly clusters) or gentle drag |
| **`mm`** | Glossy candy-coated lentil in festive colors (red, green, yellow, blue, brown, orange) with subtle `m` mark | Tap places next/selected color; toggleable "Festive Mix" auto-cycles |
| **`sprinkles`** | Rounded rectangular jimmies (holiday mix, rainbow, or gold/white) | Drag-scatter brush with spacing & random rotation |
| **`nonpareils`** | Tiny crisp sugar pearls (snow white, gold, silver, rainbow) | Shaker-style cluster scatter within brush radius |
| **`peppermint`** | Red-and-white pinwheel starlight mint | Single-tap stamp with subtle glossy bevel |
| **`gumdrop`** | Domed sugar-crystallized holiday drop (red, green, white, orange) | Single-tap stamp with fine sparkle grain |
| **`marshmallow`** | Pillowy unmelted mini marshmallow cylinder | Single-tap or soft line placement (great for snowmen & trim) |
| **`icing`** | Glossy royal icing ribbon (red, white, gold, green) | Freehand piped line tool for bows, garlands, and lettering |

### 3.3 Tracing Stencils (`src/core/stencils.js`)
Toggleable faint blue-gray printed guides visible *beneath* the translucent waxed paper:
- **Blank Tray** (default for pure freehand)
- **Classic Wreath** (single large wreath or 6-cookie batch grid)
- **Christmas Tree**
- **Five-Point Star**
- **Candy Cane**
- **Snowman**
- **Gingerbread / Heart / Bell**
- **Custom Letter / Monogram** (pick any A–Z character to trace!)

### 3.4 Multi-Layer Canvas 2D Renderer (`src/render/`)
To maintain locked 60 FPS with thousands of individual cornflakes on desktop and mobile:
1. **Layer 0 (Cached Static Background):** Aluminum baking sheet rim with rolled corners + procedural translucent waxed-paper grain + optional faint under-paper stencil. Re-rendered only on resize or stencil change.
2. **Layer 1 (Cached Dough Layer):** Offscreen canvas holding the marshmallow under-glaze, deterministic crinkled cornflakes, ambient occlusion shadows, and subtle specular highlights. Incrementally updated on stroke append; rebuilt cleanly on sculpt/undo.
3. **Layer 2 (Active Toppings & Icing):** Crisp vector/canvas pass for candies, sprinkles, and piped icing ribbons with soft contact shadows onto the cornflakes.
4. **Layer 3 (FX & Cursor Overlay):** Brush footprint preview, marshmallow gloss shimmer, cooling frost/steam particles, and gentle celebration sparkles on **Cool & Set**.

---

## 4. Architecture & Directory Structure

### 4.1 Technical Stack & Core Boundary
- **Runtime:** Plain HTML5 + native ES6 modules (`<script type="module">`), zero bundler required.
- **Headless Core Rule:** Nothing inside `src/core/` may touch the DOM or Canvas API. All stroke sampling, deterministic flake generation, sculpting physics, stencil evaluation, undo/redo, and URL serialization run headlessly in Node.js (`>= 18`) for fast `node --test` verification.
- **Pointer & Touch Support:** Unified Pointer Events (`pointerdown`, `pointermove`, `pointerup`) with `touch-action: none` on the tray canvas so drawing feels natural on mouse, trackpad, tablet stylus, and phone touchscreens.

### 4.2 Proposed Project Layout
```text
games/xmas-cookies/                # (or games/3d-checkers/xmas-cookies/ during prototyping)
├── idea.md
├── plan.md
├── index.html                     # Entry page, zero-FOUC theme boot, canvas stage, tool dock, modals
├── theme-boot.js                  # Synchronous external zero-FOUC theme boot
├── entry.json                     # Cognotik arcade catalog metadata
├── README.md                      # Player-facing arcade description & controls
├── package.json                   # Scripts: start, test, solve:theme, check:audio
├── theme.themecad.js              # ThemeCAD OKLab source (8 canonical themes + 14 core tokens)
├── tokens.css                     # Generated by ThemeCAD CLI
├── themes.js                      # Generated by ThemeCAD CLI
├── styles/
│   └── main.css                   # Responsive studio layout, game-bar clearance, 100dvh, drawer UI
├── audio/
│   └── soundtrack.tartlet         # Optional cozy holiday kitchen adaptive soundtrack
├── src/
│   ├── main.js                    # App bootstrap, mode routing, animation loop, event wiring
│   ├── urlSettings.js             # Linkable URL settings (?mode=, ?stencil=, ?tint=, #cookie=)
│   ├── themeSync.js               # Standalone-safe cognotik:theme sync
│   ├── audioSync.js               # Standalone-safe cognotik:audio sync
│   ├── core/                      # Pure headless model & logic (no DOM/Canvas)
│   │   ├── rng.js                 # Seeded mulberry32 PRNG
│   │   ├── palette.js             # Marshmallow food-coloring tints & candy color definitions
│   │   ├── cookieModel.js         # Tray state, FlakeNode strokes, Candies, Icing, Undo/Redo stack
│   │   ├── flakeGeometry.js       # Deterministic crinkled cornflake polygon generator
│   │   ├── sculpt.js              # Greased-fingers push/hollow/pinch displacement & erase
│   │   ├── candies.js             # Candy definitions, scatter math, placement rules
│   │   ├── stencils.js            # Parametric stencil shapes + A–Z letter masks + Order scoring
│   │   ├── orders.js              # Cozy Holiday Orders generator & gentle evaluator
│   │   └── serializer.js          # Compact JSON & base64url #cookie= encoder/decoder + localStorage Tin
│   ├── render/
│   │   ├── trayRenderer.js        # Layered high-DPI Canvas 2D renderer (pan, wax paper, dough, candies)
│   │   ├── prepRenderer.js        # Interactive Recipe Prep mini-stage (bowl, microwave, tint drops)
│   │   ├── fx.js                  # Cooling sheen, steam wisps, sprinkle burst & completion sparkles
│   │   └── exporter.js            # Clean PNG postcard / plated-cookie image export
│   ├── audio/
│   │   ├── audioManager.js        # Gesture unlock, mute sync, Tartlet soundtrack bridge
│   │   └── sfxEngine.js           # Procedural Web Audio SFX (crunch, squelch, plink, shaker, ding)
│   └── ui/
│       ├── toolbar.js             # Tool selector, brush size, tint swatches, candy tray, undo/redo
│       ├── prepFlow.js            # 4-step Recipe Prep overlay controls
│       ├── modals.js              # Recipe Card, Cookie Tin gallery, Share Link & Export modal
│       └── orderCard.js           # Holiday Order ticket HUD & star celebration banner
└── tests/
    ├── cookieModel.test.js        # Strokes, candy placement, undo/redo invariants
    ├── sculpt.test.js             # Push/hollow wreath carving & candy follow behavior
    ├── serializer.test.js         # URL hash round-trip, clamping, corrupted input resilience
    └── orders.test.js             # Stencil coverage & candy checklist evaluation
```

---

## 5. Cognotik Games Standards Compliance

Designed from day one to pass `docs/game-standards.md` and `npm run standards:check`:

1. **Linkable URL Settings (`src/urlSettings.js`):**
   - Query params for active studio configuration (`?mode=prep|orders`, `?stencil=wreath`, `?tint=holly-green`), omitting defaults and preserving unrelated parameters (`?theme=`, `?mute=`).
   - Compact `#cookie=<base64url>` hash for sharing any finished cookie tray with zero backend.
2. **Menubar Top-Left Clearance:**
   - Uses `--cognotik-safe-left`, `--cognotik-safe-top`, and `--cognotik-bar-height` with standalone `0px` fallbacks so the floating `"⚄ Games"` pill never overlaps the tool dock or undo controls.
   - Full-viewport shell uses `height: calc(100vh - var(--cognotik-bar-height, 0px))` paired with `100dvh`, plus `env(safe-area-inset-*)` on mobile docks.
3. **No Persistent Gameplay Title Banner:**
   - Keep the title in `<title>`, the optional welcome/prep card, and the Recipe/About modal — never a persistent `<h1>` eating canvas space during drawing.
4. **Site-Wide Theme & Audio Sync:**
   - All 8 canonical Cognotik themes + 14 core UI tokens via ThemeCAD (`cognotik:theme` + `cognotik:themechange`). Food colors (cornflake golden-tan, holly green glaze, ruby red hots, waxed paper) remain appetizing and high-contrast across both dark and light UI themes.
   - Audio mute/volume syncs with `cognotik:audio`.
5. **Accessibility & Input Ergonomics:**
   - Full keyboard shortcuts (`1–5` tools, `[`/`]` brush size, `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Shift+Z` redo, `G` toggle stencil guide, `C` cool & set).
   - Respects `prefers-reduced-motion: reduce` (disables shimmer/sparkle loops and fast-forwards cooling instantly).

---

## 6. Phased Implementation Milestones

### Milestone 1 — Core Model & Procedural Cornflake Canvas (Playable Drawing MVP)
- Scaffold project layout, `index.html`, responsive `100dvh` studio shell, and game-bar clearance CSS.
- Build headless `src/core/rng.js`, `palette.js`, `flakeGeometry.js`, and `cookieModel.js` with undo/redo.
- Build `src/render/trayRenderer.js` with waxed-paper baking sheet, glossy marshmallow under-glaze, and crinkled cornflake clusters.
- Wire pointer/touch drawing, brush sizes, food-coloring tints, clear tray, and unit tests (`cookieModel.test.js`).
- **Deliverable:** Smoothly draw convincing, glossy green (or multi-color) cornflake wreaths, trees, and letters on waxed paper.

### Milestone 2 — Candy Tray, Icing Pipe & "Greased Fingers" Sculpting
- Implement `src/core/candies.js` (red hots, M&M's, sprinkles, nonpareils, peppermints, gumdrops, mini marshmallows) with both single-tap and drag-scatter behaviors.
- Add freehand piped royal icing ribbons for wreath bows and lettering.
- Implement `src/core/sculpt.js` (push/hollow and pinch/taper) + spatula erase tool, with unit tests (`sculpt.test.js`).
- **Deliverable:** Full sculpting + decorating studio where you can drop a blob, poke a wreath hole, add 3 red hots, and pipe a red bow.

### Milestone 3 — Stencils, Cool & Set, Recipe Card & Sharing
- Implement `src/core/stencils.js` (wreath, tree, star, candy cane, snowman, bell, heart, A–Z monogram) rendered faintly under the waxed paper.
- Add the **Cool & Set** fast-forward animation (`src/render/fx.js`), PNG postcard exporter (`src/render/exporter.js`), Cookie Tin `localStorage` gallery, and `#cookie=` URL hash sharing (`src/core/serializer.js` + `serializer.test.js`).
- Add the **Recipe Card Modal** featuring the complete recipe and directions from `idea.md`.
- **Deliverable:** Complete, shareable creative toy with real-world recipe tie-in.

### Milestone 4 — Interactive Recipe Prep & Holiday Orders Mode
- Build the optional 4-step **Kitchen Prep Mode** (`src/render/prepRenderer.js`, `src/ui/prepFlow.js`): unroll wax paper → microwave & stir butter + marshmallows → squeeze food coloring & extracts → fold in cornflakes → enter Studio with your custom batch.
- Build **Holiday Orders Mode** (`src/core/orders.js`, `src/ui/orderCard.js`) with cozy order tickets and gentle star ratings + `orders.test.js`.
- **Deliverable:** Both sandbox drawing and structured playful modes work seamlessly.

### Milestone 5 — ThemeCAD, Tartlet Procedural Audio & Cognotik Polish
- Author `theme.themecad.js` and generate `tokens.css` / `themes.js` covering all 8 canonical Cognotik themes; wire `themeSync.js` and `urlSettings.js`.
- Add procedural Web Audio SFX (`sfxEngine.js`: wax paper crinkle, marshmallow squelch, cornflake crunch, candy plink, sprinkle shake, microwave ding, cooling chime) and optional Tartlet holiday soundtrack (`audioSync.js`).
- Add `entry.json`, player-facing `README.md`, SVG emblem/favicon, and run `node --test` + `npm run standards:check`.
- **Deliverable:** Polished, standards-compliant Cognotik game ready for the main arcade catalog.

---

## 7. Open Design Questions / Future Stretch Ideas
- **Multiplayer / Cookie Swap:** Share a link to a half-finished tray so a friend can decorate it, or display a virtual "Holiday Cookie Exchange" plate of 6 saved cookies.
- **3D Tilt Preview:** Optional subtle CSS/Canvas perspective tilt on the finished cooled tray to show off the glossy marshmallow sheen and raised candy domes.
- **Seasonal Cereal & Glaze Packs:** Rice Krispies, chocolate cornflakes, cocoa marshmallow, or Halloween/Valentine's candy packs selectable from the pantry drawer.
