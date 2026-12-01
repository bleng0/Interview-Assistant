import { test, expect } from "@playwright/test";
import { TARGET_VIEWPORTS, assertFitsViewportWithoutClipping } from "./helpers/viewportAssertions";

for (const vp of TARGET_VIEWPORTS) {
  test.describe(`PipeConnectGame at ${vp.name} (${vp.width}x${vp.height})`, () => {
    test("fits viewport, blocks rock clicks, and connects source to sink", async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?harness=pipe-connect&seed=42&difficulty=medium");

      await assertFitsViewportWithoutClipping(page, '[data-testid="harness-root"]', [
        '[data-testid="pipe-grid"]',
        '[data-testid="sink-status"]',
        '[data-testid="puzzle-submit-btn"]',
      ]);

      // Click a rock obstacle tile if present
      const rocks = page.locator('[data-testid^="pipe-cell-"][data-pipe-type="rock"]');
      if ((await rocks.count()) > 0) {
        await rocks.first().click();
        const violations = Number(await page.locator('[data-testid="rule-violations"]').textContent());
        expect(violations).toBeGreaterThanOrEqual(1);
      }

      const rotAttr = await page.locator('[data-testid="pipe-grid"]').getAttribute("data-rotations-needed");
      expect(rotAttr).toBeTruthy();
      const rotations = JSON.parse(rotAttr!) as Array<{ r: number; c: number; clicks: number }>;
      expect(rotations.length).toBeGreaterThanOrEqual(1);

      for (const item of rotations) {
        const cell = page.locator(`[data-testid="pipe-cell-${item.r}-${item.c}"]`);
        for (let k = 0; k < item.clicks; k++) {
          await cell.click();
        }
      }

      await expect(page.locator('[data-testid="sink-status"]')).toContainText("Connected");
      await page.locator('[data-testid="puzzle-submit-btn"]').click();
      const raw = await page.locator('[data-testid="harness-result"]').textContent();
      expect(raw).toBeTruthy();
      const result = JSON.parse(raw!);
      expect(result.solved).toBe(true);
    });
  });
}
