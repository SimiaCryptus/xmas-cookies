import { test, expect } from "@playwright/test";
import {
  clickEl,
  clickTrayPoint,
  defineEpisode,
  drawTrayRing,
  selectCandy,
  selectTool,
  showIntroSplash,
  showOutroSplash,
  waitForStudioReady,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Want the full kitchen experience? Open Kitchen Prep to walk through the real no-bake cornflake wreath recipe step by step.",
  prepPaper:
    "First, unroll waxed paper smoothly across the aluminum baking sheet so your warm marshmallow cookies lift right off.",
  prepMelt:
    "Next, microwave butter and miniature marshmallows in two quick bursts, stirring with a spatula until the glaze is velvety smooth.",
  prepCoat:
    "Choose your food coloring, splash in almond and vanilla extracts, and gently fold in four cups of crispy cornflakes until every flake is coated.",
  orders:
    "Ready for a playful prompt? Switch to Holiday Orders for cozy baking tickets with live checklists and festive star ratings.",
  completeOrder:
    "Let's bake Grandma Clara's Classic Cornflake Wreath — scoop around the ring and press on three cinnamon red hots to earn a sparkling three-star finish!",
  closing:
    "Holiday Orders keep the ideas flowing with zero timers or stress — next, we check out the Recipe Card, Cookie Tin, and themes.",
} as const;

defineEpisode(
  test,
  {
    slug: "03-kitchen-prep-and-orders",
    title: "Episode 3 — Kitchen Prep & Holiday Orders",
    testTitle: "Episode 3: Play interactive Kitchen Prep and complete a 3-star Holiday Order",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 3",
      title: "Kitchen Prep & Holiday Orders",
      subtitle: "Unroll waxed paper, melt marshmallows, fold cornflakes, and earn 3-star orders.",
      commands: ["Kitchen Prep", "Melt & Stir", "Holiday Orders", "3-Star Check"],
    });

    await page.goto(appUrl);
    await waitForStudioReady(page);
    await narrator.say(page, NARRATION.intro);

    // Step 1: Open Kitchen Prep & unroll waxed paper
    await narrator.speakDuring(page, NARRATION.prepPaper, async () => {
      await clickEl(page, "#prep-btn", paced);
      await expect(page.locator("#prep-modal")).toBeVisible();
      await clickEl(page, "#prep-actions .btn-primary", paced);
    });
    await demo.capture(page, "01-prep-wax-paper", "Kitchen Prep Step 1: Unrolling waxed paper onto the baking sheet.");

    // Step 2: Melt butter & marshmallows
    await narrator.speakDuring(page, NARRATION.prepMelt, async () => {
      await clickEl(page, "#prep-actions .btn-primary", paced); // Advance to step 2
      await clickEl(page, "#prep-actions .btn-primary", paced); // Microwave 1/2
      await page.waitForTimeout(800);
      await clickEl(page, page.locator("#prep-actions .btn", { hasText: "Stir with Spatula" }), paced);
      await clickEl(page, "#prep-actions .btn-primary", paced); // Microwave 2/2
      await page.waitForTimeout(800);
      await clickEl(page, page.locator("#prep-actions .btn", { hasText: "Stir with Spatula" }), paced);
    });

    // Step 3: Tint, extracts, and fold cornflakes
    await narrator.speakDuring(page, NARRATION.prepCoat, async () => {
      await clickEl(page, "#prep-actions .btn-accent", paced); // Advance to step 3
      await clickEl(page, '#prep-actions .swatch-btn[title="Cranberry Red"]', paced);
      await clickEl(page, page.locator("#prep-actions .btn", { hasText: "Add Almond" }), paced);
      await clickEl(page, "#prep-actions .btn-primary", paced); // Pour cornflakes
      await clickEl(page, "#prep-actions .btn-primary", paced); // Fold
      await clickEl(page, "#prep-actions .btn-primary", paced); // Fold 100%
    });
    await demo.capture(page, "02-prep-melt-and-coat", "Kitchen Prep Step 3: Folding crispy cornflakes into tinted marshmallow glaze.");

    // Finish Kitchen Prep and switch to Holiday Orders
    await narrator.speakDuring(page, NARRATION.orders, async () => {
      await clickEl(page, "#prep-actions .btn-accent", paced);
      await expect(page.locator("#prep-modal")).toBeHidden();
      await clickEl(page, "#mode-orders-btn", paced);
      await expect(page.locator("#order-card")).toBeVisible();
    });
    await demo.capture(page, "03-holiday-order-ticket", "Holiday Orders mode displaying Grandma Clara's Classic Cornflake Wreath ticket.");

    // Complete the 3-star order
    await narrator.speakDuring(page, NARRATION.completeOrder, async () => {
      await selectTool(page, "scoop", paced);
      await clickEl(page, page.locator("#tool-subcontrols .chip-btn", { hasText: /^L$/ }), paced);
      await drawTrayRing(page, 500, 350, 155, paced, 28);

      await selectTool(page, "candy", paced);
      await selectCandy(page, "Red Hot", paced);
      await clickTrayPoint(page, 500, 195, paced);
      await clickTrayPoint(page, 484, 205, paced);
      await clickTrayPoint(page, 516, 205, paced);
      if (paced) await page.waitForTimeout(500);
    });
    await expect(page.locator("#order-stars")).toHaveText("★★★");
    await demo.capture(page, "04-three-star-order", "Completed 3-star Classic Cornflake Wreath order with celebratory sparkles.");

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
