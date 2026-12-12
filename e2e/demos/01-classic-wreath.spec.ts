import { test, expect } from "@playwright/test";
import {
  clickEl,
  clickTrayPoint,
  defineEpisode,
  drawTrayPath,
  drawTrayRing,
  selectCandy,
  selectTool,
  showIntroSplash,
  showOutroSplash,
  waitForStudioReady,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to Xmas Cookies — a cozy holiday cookie studio where you scoop, sculpt, and decorate marshmallow cornflake cookies right on waxed paper.",
  scoop:
    "Drag with the Scoop tool to lay down glossy holly-green cornflake clusters. Every stroke builds textured, overlapping flakes instead of flat paint.",
  sculpt:
    "Switch to the Sculpt tool — lightly greased fingers — to poke and hollow out the center of your wreath, keeping the edges round and inviting.",
  decorate:
    "Now pick Cinnamon Red Hots from the Candy tray for a classic three-berry holly cluster, then pipe a glossy red royal icing bow underneath.",
  cool:
    "When your baking sheet looks delicious, click Cool and Set to fast-forward the fifteen-minute chill and lock every candy into the glaze.",
  closing:
    "That is a classic Christmas cornflake wreath — up next, we explore trees, monograms, and the full candy pantry.",
} as const;

defineEpisode(
  test,
  {
    slug: "01-classic-wreath",
    title: "Episode 1 — Classic Cornflake Wreaths",
    testTitle: "Episode 1: Scoop, sculpt, decorate, and set a classic wreath",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 1",
      title: "Classic Cornflake Wreaths",
      subtitle: "Scoop glossy cornflakes, hollow the wreath, add red hots, and cool to set.",
      commands: ["Scoop (1)", "Sculpt (2)", "Candy (3)", "Cool & Set (C)"],
    });

    await page.goto(appUrl);
    await waitForStudioReady(page);
    await narrator.say(page, NARRATION.intro);
    await demo.capture(page, "01-opening-tray", "Fresh waxed-paper baking sheet with the Classic Wreath guide.");

    // Scoop a chunky holly-green wreath ring
    await narrator.speakDuring(page, NARRATION.scoop, async () => {
      await clickEl(page, page.locator("#tool-subcontrols .chip-btn", { hasText: /^L$/ }), paced);
      await drawTrayRing(page, 500, 350, 155, paced, 26);
    });
    await expect(page.locator("#undo-btn")).toBeEnabled();
    await demo.capture(page, "02-holly-wreath-dough", "Holly-green marshmallow cornflakes scooped around the wreath.");

    // Poke / hollow the center with Greased Fingers Sculpt
    await narrator.speakDuring(page, NARRATION.sculpt, async () => {
      await selectTool(page, "sculpt", paced);
      await clickTrayPoint(page, 500, 350, paced);
      await clickTrayPoint(page, 500, 350, paced);
    });

    // Decorate with 3 red hots + piped red royal icing bow
    await narrator.speakDuring(page, NARRATION.decorate, async () => {
      await selectTool(page, "candy", paced);
      await selectCandy(page, "Red Hot", paced);
      // Classic 3-berry holly clusters around the wreath
      await clickTrayPoint(page, 500, 195, paced);
      await clickTrayPoint(page, 486, 204, paced);
      await clickTrayPoint(page, 514, 204, paced);

      await clickTrayPoint(page, 648, 350, paced);
      await clickTrayPoint(page, 640, 336, paced);
      await clickTrayPoint(page, 640, 364, paced);

      await clickTrayPoint(page, 352, 350, paced);
      await clickTrayPoint(page, 360, 336, paced);
      await clickTrayPoint(page, 360, 364, paced);

      // Pipe a festive red icing bow at the bottom of the wreath
      await selectTool(page, "icing", paced);
      await drawTrayPath(
        page,
        [
          [500, 505],
          [462, 484],
          [458, 514],
          [500, 505],
          [538, 484],
          [542, 514],
          [500, 505],
        ],
        paced,
      );
      await drawTrayPath(
        page,
        [
          [496, 508],
          [476, 548],
        ],
        paced,
      );
      await drawTrayPath(
        page,
        [
          [504, 508],
          [524, 548],
        ],
        paced,
      );
    });
    await demo.capture(page, "03-red-hots-and-bow", "Cinnamon red hot berry clusters and a piped royal icing bow.");

    // Cool & Set
    await narrator.speakDuring(page, NARRATION.cool, async () => {
      await clickEl(page, "#cool-btn", paced);
      if (paced) await page.waitForTimeout(900);
    });
    await expect(page.locator("#cool-btn")).toContainText("Set & Saved!");
    await demo.capture(page, "04-cooled-and-set", "Cooled and set wreath ready for the Cookie Tin.");

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
