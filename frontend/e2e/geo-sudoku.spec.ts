import { test, expect } from "@playwright/test";
import { TARGET_VIEWPORTS, assertFitsViewportWithoutClipping } from "./helpers/viewportAssertions";

for (const vp of TARGET_VIEWPORTS) {
  test.describe(`GeoSudokuGame at ${vp.name} (${vp.width}x${vp.height})`, () => {
    test("fits viewport, detects conflicts, and solves uniquely", async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?harness=geo-sudoku&seed=42&difficulty=medium");

      await assertFitsViewportWithoutClipping(page, '[data-testid="harness-root"]', [
        '[data-testid="geosudoku-grid"]',
        '[data-testid="glyph-btn-1"]',
        '[data-testid="glyph-btn-2"]',
        '[data-testid="glyph-btn-3"]',
        '[data-testid="glyph-btn-4"]',
        '[data-testid="puzzle-submit-btn"]',
      ]);

      const solAttr = await page.locator('[data-testid="geosudoku-grid"]').getAttribute("data-solution-grid");
      expect(solAttr).toBeTruthy();
      const solution = JSON.parse(solAttr!) as number[][];

      // Find first unlocked cell
      const firstEmpty = page.locator('[data-testid^="geosudoku-cell-"][data-locked="false"]').first();
      const testId = await firstEmpty.getAttribute("data-testid");
      const [, , rStr, cStr] = testId!.split("-");
      const r = Number(rStr);
      const c = Number(cStr);

      // Find a locked value in the same row to force a conflict
      const wrongVal = solution[r][(c + 1) % 4];
      await firstEmpty.click();
      await page.keyboard.press(String(wrongVal));
      await expect(firstEmpty).toHaveAttribute("data-conflict", "true");
      const violations = Number(await page.locator('[data-testid="rule-violations"]').textContent());
      expect(violations).toBeGreaterThanOrEqual(1);

      // Clear with Backspace
      await page.keyboard.press("Backspace");

      // Fill all unlocked cells with valid solution
      const unlocked = page.locator('[data-testid^="geosudoku-cell-"][data-locked="false"]');
      const count = await unlocked.count();
      for (let i = 0; i < count; i++) {
        const cell = unlocked.nth(i);
        const cid = await cell.getAttribute("data-testid");
        const parts = cid!.split("-");
        const cr = Number(parts[2]);
        const cc = Number(parts[3]);
        await cell.click();
        await page.keyboard.press(String(solution[cr][cc]));
      }

      await page.locator('[data-testid="puzzle-submit-btn"]').click();
      const raw = await page.locator('[data-testid="harness-result"]').textContent();
      expect(raw).toBeTruthy();
      const result = JSON.parse(raw!);
      expect(result.solved).toBe(true);
      expect(result.completion_ratio).toBe(1);
    });
  });
}
