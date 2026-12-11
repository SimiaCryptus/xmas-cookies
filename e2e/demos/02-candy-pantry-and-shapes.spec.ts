import { test, expect } from "@playwright/test";
import {
  clickEl,
  clickTrayPoint,
  defineEpisode,
  drawTrayPath,
  selectCandy,
  selectDoughTint,
  selectEl,
  selectTool,
  showIntroSplash,
  showOutroSplash,
  typeEl,
  waitForStudioReady,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Cornflake cookies can be any shape you imagine — trees, stars, snowmen, candy canes, or even monogram letters.",
  tree:
    "Let's pick the Christmas Tree stencil, switch to Pine Forest green, and scoop out three lush evergreen tiers with a warm Hot Cocoa trunk.",
  candies:
    "Open the Candy pantry to decorate with festive M and M ornaments, scatter holiday sprinkles across the branches, and add peppermint swirls and sugar pearls.",
  monogram:
    "Want personalized holiday cookies? Choose the Monogram Letter guide, type any letter from A to Z, and trace it in Golden Honey cornflakes.",
  undoScrape:
    "Undo, Redo, and the Scrape spatula make it effortless to tidy edges or lift stray candies without starting over.",
  closing:
    "Every color and candy is always at your fingertips — next, let's step into Kitchen Prep and Holiday Orders.",
} as const;

defineEpisode(
  test,
  {
    slug: "02-candy-pantry-and-shapes",
    title: "Episode 2 — Trees, Monograms & Candy Pantry",
    testTitle: "Episode 2: Build a Christmas tree, decorate with candies, and trace a monogram",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 2",
      title: "Trees, Monograms & Candy Pantry",
      subtitle: "Multi-color dough tints, M&M's, sprinkles, peppermints, and A–Z letter stencils.",
      commands: ["Tree Guide", "M&M's & Sprinkles", "Monogram A–Z", "Undo / Scrape"],
    });

    await page.goto(appUrl);
    await waitForStudioReady(page);
    await narrator.say(page, NARRATION.intro);

    // Switch to Christmas Tree stencil & draw layered Pine Forest tree + Cocoa trunk
    await narrator.speakDuring(page, NARRATION.tree, async () => {
      await selectEl(page, "#stencil-select", "tree", paced);
      await selectDoughTint(page, "Pine Forest", paced);
      await clickEl(page, page.locator("#tool-subcontrols .chip-btn", { hasText: /^L$/ }), paced);

      // Top, middle, and bottom pine boughs
      await drawTrayPath(page, [[500, 145], [430, 245], [570, 245], [500, 145]], paced);
      await drawTrayPath(page, [[500, 255], [380, 385], [620, 385], [500, 255]], paced);
      await drawTrayPath(page, [[500, 390], [325, 515], [675, 515], [500, 390]], paced);

      // Hot Cocoa trunk
      await selectDoughTint(page, "Hot Cocoa", paced);
      await clickEl(page, page.locator("#tool-subcontrols .chip-btn", { hasText: /^M$/ }), paced);
      await drawTrayPath(page, [[485, 550], [515, 550], [500, 590]], paced);
    });
    await demo.capture(page, "01-tree-stencil", "Layered Pine Forest cornflake tree with a Hot Cocoa trunk.");

    // Decorate with M&Ms, Sprinkles, Peppermints, and Sugar Pearls
    await narrator.speakDuring(page, NARRATION.candies, async () => {
      await selectTool(page, "candy", paced);
      await selectCandy(page, "M&M", paced);
      await clickTrayPoint(page, 500, 180, paced);
      await clickTrayPoint(page, 455, 295, paced);
      await clickTrayPoint(page, 545, 315, paced);
      await clickTrayPoint(page, 410, 445, paced);
      await clickTrayPoint(page, 500, 465, paced);
      await clickTrayPoint(page, 595, 450, paced);

      await selectCandy(page, "Jimmies", paced);
      await drawTrayPath(page, [[450, 225], [550, 225]], paced);
      await drawTrayPath(page, [[400, 360], [600, 360]], paced);
      await drawTrayPath(page, [[355, 495], [645, 495]], paced);

      await selectCandy(page, "Mint", paced);
      await clickTrayPoint(page, 500, 130, paced);

      await selectCandy(page, "Pearls", paced);
      await drawTrayPath(page, [[470, 275], [530, 425]], paced);
    });
    await demo.capture(page, "02-decorated-tree", "Decorated tree with M&M ornaments, holiday jimmies, peppermint star, and sugar pearls.");

    // Clear and trace a Golden Honey Monogram Letter 'S'
    await narrator.speakDuring(page, NARRATION.monogram, async () => {
      await clickEl(page, "#clear-btn", paced);
      await selectEl(page, "#stencil-select", "letter", paced);
      await expect(page.locator("#letter-input")).toBeVisible();
      await typeEl(page, "#letter-input", "S", paced);

      await selectTool(page, "scoop", paced);
      await selectDoughTint(page, "Golden Honey", paced);
      await clickEl(page, page.locator("#tool-subcontrols .chip-btn", { hasText: /^L$/ }), paced);

      await drawTrayPath(
        page,
        [
          [600, 215],
          [520, 165],
          [420, 195],
          [410, 275],
          [500, 345],
          [600, 415],
          [580, 510],
          [480, 540],
          [395, 490],
        ],
        paced,
      );
    });
    await demo.capture(page, "03-monogram-letter", "Golden Honey monogram 'S' cookie traced over the under-paper letter guide.");

    // Quick demonstrate Undo/Redo + Scrape spatula
    await narrator.speakDuring(page, NARRATION.undoScrape, async () => {
      await selectTool(page, "candy", paced);
      await selectCandy(page, "Gumdrop", paced);
      await clickTrayPoint(page, 500, 170, paced);
      await clickTrayPoint(page, 500, 345, paced);
      await clickTrayPoint(page, 500, 535, paced);
      await clickEl(page, "#undo-btn", paced);
      await clickEl(page, "#redo-btn", paced);
    });
    await demo.capture(page, "04-candy-pantry-detail", "Monogram cookie accented with sugar-dusted holiday gumdrops.");

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
