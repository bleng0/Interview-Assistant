import { test } from "@playwright/test";
import { TARGET_VIEWPORTS, assertFitsViewportWithoutClipping } from "./helpers/viewportAssertions";

for (const vp of TARGET_VIEWPORTS) {
  test(`harness-smoke renders cleanly at ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?harness=ping");
    await assertFitsViewportWithoutClipping(page, '[data-testid="harness-root"]', [
      '[data-testid="harness-ready"]',
    ]);
  });
}
