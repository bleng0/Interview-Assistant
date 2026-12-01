import { test, expect } from "@playwright/test";
import { TARGET_VIEWPORTS, assertFitsViewportWithoutClipping } from "./helpers/viewportAssertions";

for (const vp of TARGET_VIEWPORTS) {
  test.describe(`Interview Aptitude Flow at ${vp.name} (${vp.width}x${vp.height})`, () => {
    test("completes AptitudeArena -> FeedbackCard (cognitive web) -> InterviewSummary (26-spoke web)", async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?harness=interview-flow&seed=42&difficulty=easy");

      // Step 1: AptitudeArena mounts inside 100dvh without clipping
      await assertFitsViewportWithoutClipping(page, '[data-testid="aptitude-arena"]', [
        '[data-testid="eight-puzzle-board"]',
        '[data-testid="eight-puzzle-goal"]',
        '[data-testid="dpad-UP"]',
        '[data-testid="puzzle-submit-btn"]',
      ]);

      // Solve Q1 deterministically
      const dirsAttr = await page
        .locator('[data-testid="eight-puzzle-board"]')
        .getAttribute("data-solution-directions");
      const solutionDirs = JSON.parse(dirsAttr!) as string[];
      for (const dir of solutionDirs) {
        await page.locator(`[data-testid="dpad-${dir}"]`).click();
      }
      await page.locator('[data-testid="puzzle-submit-btn"]').click();

      // Step 2: Cognitive EvaluationWebChart renders with 8 spokes
      await expect(page.locator('[data-testid="flow-stage"]')).toContainText("feedback");
      await expect(page.locator('[data-testid^="web-vertex-"]')).toHaveCount(8);

      // Step 3: Proceed to InterviewSummary -> 26-spoke EvaluationWebChart with all 7 sectors
      await page.locator('[data-testid="flow-to-summary-btn"]').click();
      await expect(page.locator('[data-testid="flow-stage"]')).toContainText("summary");
      await expect(page.locator('[data-testid^="web-vertex-"]')).toHaveCount(26);
      await expect(page.locator('[data-testid^="sector-pill-"]')).toHaveCount(7);
    });
  });
}
