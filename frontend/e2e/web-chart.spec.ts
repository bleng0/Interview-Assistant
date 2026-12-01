import { test, expect } from "@playwright/test";
import {
  TARGET_VIEWPORTS,
  assertFitsViewportWithoutClipping,
  assertNoBoxOverlap,
} from "./helpers/viewportAssertions";

for (const vp of TARGET_VIEWPORTS) {
  test.describe(`EvaluationWebChart at ${vp.name} (${vp.width}x${vp.height})`, () => {
    test("renders 26 spokes, 7 sector pills, non-overlapping labels, interactive tooltip & filter", async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?harness=web-chart&mode=26");

      await assertFitsViewportWithoutClipping(page, '[data-testid="harness-root"]', [
        '[data-testid="evaluation-web-svg"]',
      ]);

      await expect(page.locator('[data-testid^="web-vertex-"]')).toHaveCount(26);
      await expect(page.locator('[data-testid^="sector-pill-"]')).toHaveCount(7);

      const pointsAttr = await page.locator('[data-testid="evaluation-web-polygon"]').getAttribute("points");
      expect(pointsAttr).toBeTruthy();
      expect(pointsAttr!).not.toContain("NaN");

      await assertNoBoxOverlap(page, '[data-testid^="web-label-"]');

      await page.locator('[data-testid="web-vertex-result_quantification"]').hover();
      const tooltip = page.locator('[data-testid="web-tooltip"]');
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toContainText("Result (R)");

      await page.locator('[data-testid="sector-pill-communication"]').click();
      await expect(page.locator('[data-testid^="subscore-row-"]')).toHaveCount(5);
    });

    test("renders legacy attempt without NaN SVG coordinates", async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?harness=web-chart&mode=legacy");

      await expect(page.locator('[data-testid^="web-vertex-"]')).toHaveCount(22);
      const pointsAttr = await page.locator('[data-testid="evaluation-web-polygon"]').getAttribute("points");
      expect(pointsAttr).toBeTruthy();
      expect(pointsAttr!).not.toContain("NaN");
    });
  });
}
