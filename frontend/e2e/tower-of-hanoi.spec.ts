import { test, expect } from "@playwright/test";
import { TARGET_VIEWPORTS, assertFitsViewportWithoutClipping } from "./helpers/viewportAssertions";

for (const vp of TARGET_VIEWPORTS) {
  test.describe(`TowerOfHanoiGame at ${vp.name} (${vp.width}x${vp.height})`, () => {
    test("fits viewport, blocks illegal larger-on-smaller move, and solves optimally", async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?harness=tower-of-hanoi&seed=42&difficulty=easy");

      await assertFitsViewportWithoutClipping(page, '[data-testid="harness-root"]', [
        '[data-testid="hanoi-goal-preview"]',
        '[data-testid="hanoi-peg-0"]',
        '[data-testid="hanoi-peg-1"]',
        '[data-testid="hanoi-peg-2"]',
        '[data-testid="puzzle-submit-btn"]',
      ]);

      // Attempt illegal move: move smallest disk from peg 0 to peg 1, then try moving larger disk from peg 0 onto peg 1
      await page.keyboard.press("1");
      await page.keyboard.press("2");
      await page.keyboard.press("1");
      await page.keyboard.press("2");
      const violations = Number(await page.locator('[data-testid="rule-violations"]').textContent());
      expect(violations).toBeGreaterThanOrEqual(1);

      // Reset and execute optimal solutionMoves
      await page.locator('[data-testid="puzzle-reset-btn"]').click();
      const movesAttr = await page.locator('[data-testid="hanoi-stage"]').getAttribute("data-solution-moves");
      expect(movesAttr).toBeTruthy();
      const solutionMoves = JSON.parse(movesAttr!) as Array<[number, number]>;
      expect(solutionMoves.length).toBeGreaterThanOrEqual(3);

      for (const [from, to] of solutionMoves) {
        await page.keyboard.press(String(from + 1));
        await page.keyboard.press(String(to + 1));
      }

      await page.locator('[data-testid="puzzle-submit-btn"]').click();
      const raw = await page.locator('[data-testid="harness-result"]').textContent();
      expect(raw).toBeTruthy();
      const result = JSON.parse(raw!);
      expect(result.solved).toBe(true);
      expect(result.moves_taken).toBe(result.optimal_moves);
    });
  });
}
