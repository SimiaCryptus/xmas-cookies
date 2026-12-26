import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  DEFAULT_CALIBRATION_TIERS,
  DemoNarrator,
  DemoReport,
  DemoTimeline,
  SKILL_PROFILES,
  buildPlaytestConfigUrl,
  createSeededRng,
  getDifficultyMeta,
  installDemoCursor,
  startStaticServer,
  summarizePlaytestTrials,
  writePlaytestArtifacts,
  type PlaytestConfigSnapshot,
  type PlaytestLiveMetrics,
  type PlaytestTrialRecord,
  type SkillProfileName,
  type TrialOutcome,
} from "@cognotik/e2e-demo-kit";
import {
  DEMO_ROOT,
  harness,
  showIntroSplash,
  showOutroSplash,
  trayToClient,
  waitForStudioReady,
} from "../fixtures/demoHarness.ts";

const PLAYTEST_DIR = path.join(DEMO_ROOT, "playtest");
const TRIALS_PER_TIER = Math.max(
  1,
  Number.parseInt(process.env.PLAYTEST_TRIALS ?? "3", 10) || 3,
);
const TIERS = (process.env.PLAYTEST_TIERS ?? DEFAULT_CALIBRATION_TIERS.join(","))
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const MAX_TRIAL_MS = Math.max(
  6_000,
  Number.parseInt(process.env.PLAYTEST_MAX_TRIAL_MS ?? "14000", 10) || 14_000,
);

const NARRATION = {
  intro:
    "Welcome to the Xmas Cookies difficulty calibration report. A fair Playwright baker fulfills Holiday Orders by scooping dough along the visible stencil ring, placing required candies, and delivering the tray.",
  grade3:
    "At Grade 3, high-visibility stencils, lenient coverage and candy counts, and no rush timer let young bakers decorate freely.",
  normal:
    "At Grade 10 Normal, standard Holiday Order coverage and candy counts set the cozy holiday bakery baseline.",
  insane:
    "At Insane difficulty, faint stencils, strict neatness and tint matching, higher candy counts, and a 60-second bakery rush test precision.",
  outro:
    "All trial statistics, difficulty curves, and clickable configuration links are captured in the companion HTML report.",
} as const;

interface CookiesVisibleState {
  trayWidth: number;
  trayHeight: number;
  canvasRect: { x: number; y: number; width: number; height: number };
  mode: string;
  tool: string;
  tintId: string;
  stencil: string;
  order: {
    id: string;
    stencil: string;
    recommendedTint: string;
    candies: Array<{ type: string; min: number; label: string }>;
    requireIcing: boolean;
  } | null;
  orderTimeRemaining: number;
  lastOrderStars: number;
}

async function runCookiesTrial(
  page: Page,
  appUrl: string,
  difficultyId: string,
  seed: string,
  skill: SkillProfileName,
  options?: { maxMs?: number; captureMid?: (label: string) => Promise<void> },
): Promise<PlaytestTrialRecord> {
  const profile = SKILL_PROFILES[skill];
  const rng = createSeededRng(`${difficultyId}:${seed}:${skill}`);
  const startedAt = Date.now();
  const queryUrl = buildPlaytestConfigUrl(appUrl, {
    difficultyId,
    seed,
    extraParams: { mode: "orders" },
  });

  await page.goto(queryUrl, { waitUntil: "domcontentloaded" });
  await waitForStudioReady(page);
  await page.waitForFunction(() => Boolean((window as any).__cognotikPlaytest));

  // Ensure Scoop tool is selected
  await page.locator('[data-tool="scoop"]').click().catch(() => {});
  await page.waitForTimeout(80);

  // Fair baker traces the visible wreath stencil (center ~500, 350, radius ~165) with human motor jitter
  const jitterPx = 32 * (0.6 + profile.jitter * 3.2);
  const cx = 500;
  const cy = 350;
  const r = 165;
  const segments = 18;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = -Math.PI / 2 + (i / segments) * Math.PI * 2;
    const jx = (rng() - 0.5) * 2 * jitterPx;
    const jy = (rng() - 0.5) * 2 * jitterPx;
    pts.push([cx + Math.cos(a) * r + jx, cy + Math.sin(a) * r + jy]);
  }

  const first = await trayToClient(page, pts[0][0], pts[0][1]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (let i = 1; i < pts.length; i += 1) {
    const p = await trayToClient(page, pts[i][0], pts[i][1]);
    await page.mouse.move(p.x, p.y, { steps: 2 });
  }
  await page.mouse.up();

  // Switch to Candy tool and place Red Hots around the wreath
  await page.locator('[data-tool="candy"]').click().catch(() => {});
  await page.waitForTimeout(60);
  const candyCount = 5;
  for (let i = 0; i < candyCount; i += 1) {
    const a = (i / candyCount) * Math.PI * 2 + rng() * 0.25;
    const pt = await trayToClient(
      page,
      cx + Math.cos(a) * r + (rng() - 0.5) * 18,
      cy + Math.sin(a) * r + (rng() - 0.5) * 18,
    );
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(40);
  }

  if (options?.captureMid) {
    await options.captureMid(`${difficultyId} (${seed})`);
  }

  // Deliver the order
  const deliverBtn = page.locator("#order-deliver-btn");
  if (await deliverBtn.isVisible().catch(() => false)) {
    await deliverBtn.click().catch(() => {});
    await page.waitForTimeout(180);
  }

  const finalSnap = await page.evaluate(() => {
    const pt = (window as any).__cognotikPlaytest;
    return {
      phase: pt.getPhase() as string,
      cfg: pt.getConfig() as PlaytestConfigSnapshot,
      metrics: pt.getMetrics() as PlaytestLiveMetrics,
      visible: pt.getVisibleState() as CookiesVisibleState,
    };
  });

  const stars = Number((finalSnap.metrics.custom as any)?.stars ?? 0);
  const outcome: TrialOutcome = stars >= 1 ? "won" : "lost";

  return {
    gameId: "xmas-cookies",
    difficultyId,
    difficultyRank: getDifficultyMeta(difficultyId).rank,
    levelOrMode: finalSnap.cfg.levelOrMode ?? "order-1",
    seed,
    skillProfile: skill,
    outcome,
    score: finalSnap.metrics.score,
    elapsedMs: Math.max(100, Date.now() - startedAt),
    moves: finalSnap.metrics.moves ?? segments + candyCount,
    progress: finalSnap.metrics.progress ?? 0,
    mistakes: finalSnap.metrics.mistakes ?? 0,
    configUrl: buildPlaytestConfigUrl("../../index.html", {
      difficultyId,
      seed,
      extraParams: { mode: "orders" },
    }),
    params: finalSnap.cfg.params,
    custom: finalSnap.metrics.custom,
    timestamp: new Date().toISOString(),
  };
}

test.describe("Xmas Cookies — Fair Playtest & Difficulty Calibration", () => {
  test("runs multi-seed difficulty benchmark and builds narrated HTML analysis report", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const server = await (harness.config.startServer
      ? harness.config.startServer()
      : startStaticServer({
          rootDir: harness.config.repoRoot,
          ...(harness.config.server ?? {}),
        }));

    const timeline = new DemoTimeline({
      slug: "playtest",
      title: "Xmas Cookies — Difficulty Playtest & Calibration",
    });
    const report = new DemoReport({
      demoDir: PLAYTEST_DIR,
      demoRoot: DEMO_ROOT,
      slug: "playtest",
      title: "Xmas Cookies — Difficulty Playtest & Calibration Report",
      projectName: "Xmas Cookies",
      tokensCssPath: harness.config.tokensCssPath,
      timeline,
    });
    const narrator = new DemoNarrator({
      demoDir: PLAYTEST_DIR,
      ...(harness.config.narrator ?? {}),
    });

    report.init();
    await installDemoCursor(page);
    await narrator.prerender(Object.values(NARRATION));
    narrator.start();

    const trials: PlaytestTrialRecord[] = [];

    try {
      await showIntroSplash(page, narrator, {
        badge: "Playtest Analysis",
        title: "Xmas Cookies",
        subtitle: "Fair Simulated Baker · Empirical Difficulty Calibration",
        commands: ["playtest:bench", "playtest:report"],
      });

      report.startSection("Empirical Benchmark Sweep");
      report.logNarration(NARRATION.intro);

      const showcaseTiers = new Set(["grade-3", "grade-10", "insane"]);
      for (const tier of TIERS) {
        for (let i = 0; i < TRIALS_PER_TIER; i += 1) {
          const seed = `cal-${String(i + 1).padStart(2, "0")}`;
          const isShowcase = i === 0 && showcaseTiers.has(tier);
          const rec = await runCookiesTrial(page, server.url, tier, seed, "average", {
            captureMid: isShowcase
              ? async (label) => {
                  await report.capture(
                    page,
                    `mid-${tier}`,
                    `Decorated Holiday Order tray at ${label}.`,
                  );
                }
              : undefined,
          });
          trials.push(rec);
        }
      }
      report.endSection("passed");

      report.startSection("Difficulty Contrast Showcase");
      for (const [tier, line] of [
        ["grade-3", NARRATION.grade3],
        ["grade-10", NARRATION.normal],
        ["insane", NARRATION.insane],
      ] as const) {
        report.logNarration(line);
        await narrator.speakDuring(page, line, async () => {
          await runCookiesTrial(page, server.url, tier, "showcase-01", "average", {
            maxMs: narrator.enabled ? 7000 : 2500,
          });
        });
        await report.capture(
          page,
          `showcase-${tier}`,
          `Evaluated Holiday Order at ${getDifficultyMeta(tier).label}.`,
        );
      }
      report.endSection("passed");

      const summary = summarizePlaytestTrials(trials, {
        gameId: "xmas-cookies",
        gameTitle: "Xmas Cookies",
        archetype: "Creative Sandbox / Holiday Order Fulfillment",
        scoringMode: "win-loss",
        notes: [
          `Fair pointer-tracing baker (average profile: ${Math.round(SKILL_PROFILES.average.jitter * 100)}% hand jitter, 5 candies placed per wreath).`,
          `Tested ${TRIALS_PER_TIER} seeded Holiday Order trials across ${TIERS.length} difficulty tiers.`,
        ],
      });
      writePlaytestArtifacts(PLAYTEST_DIR, trials, summary);
      report.attachPlaytestSummary(summary);

      report.startSection("Calibration Summary");
      report.logNarration(NARRATION.outro);
      await narrator.say(page, NARRATION.outro);
      await showOutroSplash(page, narrator);
      report.endSection("passed");

      expect(trials.length).toBeGreaterThan(0);
    } finally {
      const video = page.video();
      await page.close().catch(() => {});
      const rawVideoPath = video ? await video.path().catch(() => undefined) : undefined;
      if (narrator.enabled && rawVideoPath) {
        const composed = narrator.composeVideo(rawVideoPath);
        if (composed) {
          report.setVideo(composed);
        }
      }
      report.write();
      await server.stop();
    }
  });
});
