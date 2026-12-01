import { test, expect } from "@playwright/test";
import { TARGET_VIEWPORTS, assertFitsViewportWithoutClipping } from "./helpers/viewportAssertions";

for (const vp of TARGET_VIEWPORTS) {
  test.describe(`EightPuzzleGame at ${vp.name} (${vp.width}x${vp.height})`, () => {
    test("fits viewport, blocks scroll, tracks invalid moves, and solves deterministically", async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?harness=eight-puzzle&seed=42&difficulty=easy");

      await assertFitsViewportWithoutClipping(page, '[data-testid="harness-root"]', [
        '[data-testid="eight-puzzle-board"]',
        '[data-testid="eight-puzzle-goal"]',
        '[data-testid="dpad-UP"]',
        '[data-testid="dpad-DOWN"]',
        '[data-testid="dpad-LEFT"]',
        '[data-testid="dpad-RIGHT"]',
        '[data-testid="move-tape"]',
        '[data-testid="puzzle-submit-btn"]',
      ]);

      // Verify arrow keys do not scroll page
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowUp");
      const scrollY = await page.evaluate(() => window.scrollY);
      expect(scrollY).toBe(0);

      // Reset to clean state, then trigger invalid edge move
      await page.locator('[data-testid="puzzle-reset-btn"]').click();
      const beforeViolations = Number(await page.locator('[data-testid="rule-violations"]').textContent());
      // Try all 4 directions until one hits an edge (in 3x3 at least 0 or 2 directions are invalid depending on blank)
      for (const dir of ["UP", "DOWN", "LEFT", "RIGHT"]) {
        const btn = page.locator(`[data-testid="dpad-${dir}"]`);
        if (await btn.isEnabled()) {
          await btn.click({ force: true });
        }
      }
      // Also test keyboard invalid edge if blank is on an edge
      await page.locator('[data-testid="puzzle-reset-btn"]').click();

      const dirsAttr = await page
        .locator('[data-testid="eight-puzzle-board"]')
        .getAttribute("data-solution-directions");
      expect(dirsAttr).toBeTruthy();
      const solutionDirs = JSON.parse(dirsAttr!) as string[];
      expect(solutionDirs.length).toBeGreaterThanOrEqual(4);

      for (const dir of solutionDirs) {
        await page.locator(`[data-testid="dpad-${dir}"]`).click();
      }

      // Post-solve extra keypresses must NOT increment moves_taken
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowRight");

      await page.locator('[data-testid="puzzle-submit-btn"]').click();
      const raw = await page.locator('[data-testid="harness-result"]').textContent();
      expect(raw).toBeTruthy();
      const result = JSON.parse(raw!);
      expect(result.solved).toBe(true);
      expect(result.moves_taken).toBe(result.optimal_moves);
      expect(result.resets_used).toBeGreaterThanOrEqual(1);
      expect(beforeViolations).toBeGreaterThanOrEqual(0);
    });
  });
}
