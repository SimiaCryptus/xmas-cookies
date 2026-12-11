import { test, expect } from "@playwright/test";
import {
  clickEl,
  clickTrayPoint,
  defineEpisode,
  demoPressKey,
  drawTrayPath,
  drawTrayRing,
  selectCandy,
  selectDoughTint,
  selectEl,
  selectTool,
  showIntroSplash,
  showOutroSplash,
  switchTheme,
  typeEl,
  waitForStudioReady,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "In our final episode, let's build a marshmallow snowman, tuck it into your airtight Cookie Tin, inspect the real recipe, and explore Cognotik themes.",
  snowman:
    "Switch to the Snowman stencil and Snow Marshmallow glaze, scoop three stacked snowballs, and dress them with gumdrop buttons and mini marshmallows.",
  tinAndShare:
    "Save your baking sheet into the Cookie Tin so you can reopen it anytime, or open Share to copy a link that packs your whole tray inside the URL — or export a PNG postcard.",
  recipe:
    "Whenever you feel inspired to bake for real, click Recipe to pull up the full ingredients list and microwave directions right inside the studio.",
  themesAndClassic:
    "Xmas Cookies also includes Classic Mode for traditional green-and-red wreaths, plus all eight Cognotik themes so the interface looks crisp in light or dark mode.",
  closing:
    "Grab a spoon, shape your favorite holiday cookies, and share your baking sheet with friends. Thanks for watching!",
} as const;

defineEpisode(
  test,
  {
    slug: "04-recipe-tin-and-themes",
    title: "Episode 4 — Cookie Tin, Recipe Card & Themes",
    testTitle: "Episode 4: Build a snowman, save to Cookie Tin, view Recipe Card, and switch themes",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 4",
      title: "Cookie Tin, Recipe & Themes",
      subtitle: "Save trays, share URLs, bake the real recipe, and switch Cognotik themes.",
      commands: ["Cookie Tin", "Share / PNG", "Recipe Card", "Classic & Themes"],
    });

    await page.goto(appUrl);
    await waitForStudioReady(page);
    await narrator.say(page, NARRATION.intro);

    // Build a Snowman cookie
    await narrator.speakDuring(page, NARRATION.snowman, async () => {
      await selectEl(page, "#stencil-select", "snowman", paced);
      await selectTool(page, "scoop", paced);
      await selectDoughTint(page, "Snow Marshmallow", paced);
      await clickEl(page, page.locator("#tool-subcontrols .chip-btn", { hasText: /^L$/ }), paced);

      await drawTrayRing(page, 500, 190, 42, paced, 14);
      await drawTrayRing(page, 500, 330, 62, paced, 16);
      await drawTrayRing(page, 500, 495, 84, paced, 18);
      await clickTrayPoint(page, 500, 190, paced);
      await clickTrayPoint(page, 500, 330, paced);
      await clickTrayPoint(page, 500, 495, paced);

      // Gumdrop buttons & mini marshmallow scarf/trim
      await selectTool(page, "candy", paced);
      await selectCandy(page, "Gumdrop", paced);
      await clickTrayPoint(page, 500, 300, paced);
      await clickTrayPoint(page, 500, 340, paced);
      await clickTrayPoint(page, 500, 380, paced);

      await selectCandy(page, "Red Hot", paced);
      await clickTrayPoint(page, 482, 180, paced);
      await clickTrayPoint(page, 518, 180, paced);

      // Red icing scarf
      await selectTool(page, "icing", paced);
      await drawTrayPath(
        page,
        [
          [445, 250],
          [500, 260],
          [555, 250],
          [545, 295],
        ],
        paced,
      );
    });
    await demo.capture(page, "01-snowman-cookie", "Snow Marshmallow snowman cookie with gumdrop buttons and a piped scarf.");

    // Save to Cookie Tin & open Share modal
    await narrator.speakDuring(page, NARRATION.tinAndShare, async () => {
      await clickEl(page, "#tin-btn", paced);
      await expect(page.locator("#tin-modal")).toBeVisible();
      await typeEl(page, "#tin-save-name", "Frosty Batch", paced);
      await clickEl(page, "#tin-save-btn", paced);
      await expect(page.locator(".tin-card")).toHaveCount(1);
    });
    await demo.capture(page, "02-cookie-tin-gallery", "Airtight Cookie Tin gallery storing saved cookie batches with live thumbnails.");

    await demoPressKey(page, "Escape", paced);
    await clickEl(page, "#share-btn", paced);
    await expect(page.locator("#share-modal")).toBeVisible();
    await expect(page.locator("#share-url-input")).toHaveValue(/#cookie=/);
    await demoPressKey(page, "Escape", paced);

    // Open Real Recipe Card
    await narrator.speakDuring(page, NARRATION.recipe, async () => {
      await clickEl(page, "#recipe-btn", paced);
      await expect(page.locator("#recipe-modal")).toBeVisible();
    });
    await demo.capture(page, "03-recipe-card", "Built-in Christmas Cornflake Wreaths recipe card with ingredients and directions.");
    await demoPressKey(page, "Escape", paced);

    // Toggle Classic Mode and showcase ThemeCAD themes
    await narrator.speakDuring(page, NARRATION.themesAndClassic, async () => {
      await clickEl(page, "#classic-btn", paced);
      await expect(page.locator("#classic-btn")).toContainText("Classic: ON");

      await switchTheme(page, "newGame");
      if (paced) await page.waitForTimeout(700);
      await switchTheme(page, "questLog");
      if (paced) await page.waitForTimeout(700);
      await switchTheme(page, "synthwave");
      if (paced) await page.waitForTimeout(700);
    });
    await demo.capture(page, "04-theme-showcase", "Studio in Synthwave theme with Classic Mode active while food colors stay crisp.");

    await switchTheme(page, "mainMenu");
    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
