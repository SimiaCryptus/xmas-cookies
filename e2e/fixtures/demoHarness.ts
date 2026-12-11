import path from "node:path";
import { expect, type Page } from "@playwright/test";
import {
  createDemoHarness,
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
} from "@cognotik/e2e-demo-kit";

export {
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
};

const E2E_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(E2E_ROOT, "..");

export const harness = createDemoHarness({
  projectName: "Xmas Cookies",
  brandLabel: "Xmas Cookies",
  repoRoot: REPO_ROOT,
  repoUrl: "https://games.cognotik.com/games/xmas-cookies/",
  installCmd: "python3 -m http.server 8766",
  tokensCssPath: path.join(REPO_ROOT, "tokens.css"),
  defaultTheme: "mainMenu",
});

export const {
  DEMO_ROOT,
  SERIES_DIR,
  setupEpisode,
  defineEpisode,
  showIntroSplash,
  showOutroSplash,
  buildSeriesIndex,
} = harness;

// --- Xmas Cookies deterministic helpers ---

const TRAY_W = 1000;
const TRAY_H = 700;

/** Wait for the studio canvas and toolbar to be visibly mounted and painted. */
export async function waitForStudioReady(page: Page): Promise<void> {
  const canvas = page.locator("#tray-canvas");
  await expect(canvas).toBeVisible();
  await page.waitForFunction(() => {
    const c = document.getElementById("tray-canvas") as HTMLCanvasElement | null;
    return Boolean(c && c.width > 0 && c.height > 0);
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/** Convert logical 1000x700 tray coordinates to page client (x, y) coordinates. */
export async function trayToClient(
  page: Page,
  tx: number,
  ty: number,
): Promise<{ x: number; y: number }> {
  const box = await page.locator("#tray-canvas").boundingBox();
  if (!box) throw new Error("#tray-canvas has no bounding box");
  const scale = Math.min(box.width / TRAY_W, box.height / TRAY_H);
  const offsetX = (box.width - TRAY_W * scale) * 0.5;
  const offsetY = (box.height - TRAY_H * scale) * 0.5;
  return {
    x: box.x + offsetX + tx * scale,
    y: box.y + offsetY + ty * scale,
  };
}

/** Click an exact logical (tx, ty) coordinate on the waxed-paper baking sheet. */
export async function clickTrayPoint(
  page: Page,
  tx: number,
  ty: number,
  paced: boolean,
): Promise<void> {
  const pt = await trayToClient(page, tx, ty);
  await demoClickPoint(page, pt.x, pt.y, paced);
}

/** Drag smoothly along a sequence of logical (tx, ty) points on the baking sheet. */
export async function drawTrayPath(
  page: Page,
  points: Array<[number, number]>,
  paced: boolean,
): Promise<void> {
  if (points.length === 0) return;
  const first = await trayToClient(page, points[0][0], points[0][1]);
  await demoHoverPoint(page, first.x, first.y, paced);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();

  const stepsPerSeg = paced ? 4 : 1;
  for (let i = 1; i < points.length; i++) {
    const prev = await trayToClient(page, points[i - 1][0], points[i - 1][1]);
    const curr = await trayToClient(page, points[i][0], points[i][1]);
    for (let s = 1; s <= stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      await page.mouse.move(prev.x + (curr.x - prev.x) * t, prev.y + (curr.y - prev.y) * t);
    }
    if (paced) await page.waitForTimeout(25);
  }
  await page.mouse.up();
}

/** Draw a circular wreath ring centered at (cx, cy) with radius r. */
export async function drawTrayRing(
  page: Page,
  cx: number,
  cy: number,
  r: number,
  paced: boolean,
  segments = 24,
): Promise<void> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const a = -Math.PI / 2 + (i / segments) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  await drawTrayPath(page, pts, paced);
}

/** Click a CSS selector or Locator via demoClick. */
export async function clickEl(
  page: Page,
  target: string | ReturnType<Page["locator"]>,
  paced: boolean,
): Promise<void> {
  const loc = typeof target === "string" ? page.locator(target) : target;
  await demoClick(page, loc, paced);
}

/** Select an option on a CSS selector or Locator via demoSelect. */
export async function selectEl(
  page: Page,
  target: string | ReturnType<Page["locator"]>,
  value: string,
  paced: boolean,
): Promise<void> {
  const loc = typeof target === "string" ? page.locator(target) : target;
  await demoSelect(page, loc, value, paced);
}

/** Type into an input selector or Locator via demoType. */
export async function typeEl(
  page: Page,
  target: string | ReturnType<Page["locator"]>,
  value: string,
  paced: boolean,
): Promise<void> {
  const loc = typeof target === "string" ? page.locator(target) : target;
  await demoType(page, loc, value, paced);
}

/** Switch to one of the 5 studio tools: scoop | sculpt | candy | icing | erase. */
export async function selectTool(
  page: Page,
  tool: "scoop" | "sculpt" | "candy" | "icing" | "erase",
  paced: boolean,
): Promise<void> {
  await demoClick(page, page.locator(`[data-tool="${tool}"]`), paced);
}

/** Pick a food-coloring tint swatch by its accessible name (e.g. "Holly Green", "Pine Forest"). */
export async function selectDoughTint(
  page: Page,
  tintName: string,
  paced: boolean,
): Promise<void> {
  await demoClick(page, page.locator(`#tool-subcontrols .swatch-btn[title="${tintName}"]`), paced);
}

/** Select a candy chip button in the Candy sub-controls by its short label (e.g. "Red Hot", "M&M"). */
export async function selectCandy(
  page: Page,
  shortName: string,
  paced: boolean,
): Promise<void> {
  await demoClick(
    page,
    page.locator("#tool-subcontrols .chip-btn", { hasText: new RegExp(`^${shortName}$`) }),
    paced,
  );
}

/** Apply a ThemeCAD theme via cognotik:themechange event (same contract as <cognotik-game-bar>). */
export async function switchTheme(page: Page, themeId: string): Promise<void> {
  await page.evaluate((id) => {
    document.dispatchEvent(
      new CustomEvent("cognotik:themechange", {
        detail: { choice: id, theme: id, source: "bar" },
      }),
    );
  }, themeId);
  await page.waitForTimeout(80);
}
