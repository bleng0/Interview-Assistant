import { test, expect } from "@playwright/test";
import { TARGET_VIEWPORTS, assertFitsViewportWithoutClipping } from "./helpers/viewportAssertions";

for (const vp of TARGET_VIEWPORTS) {
  test.describe(`PatternMemoryGame at ${vp.name} (${vp.width}x${vp.height})`, () => {
    test("fits viewport, ignores watch clicks, logs wrong recall, and completes 3 rounds", async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?harness=pattern-memory&seed=42&difficulty=easy&flashMs=80");

      await assertFitsViewportWithoutClipping(page, '[data-testid="harness-root"]', [
        '[data-testid="memory-grid"]',
        '[data-testid="memory-round-badge"]',
        '[data-testid="puzzle-submit-btn"]',
      ]);

      // During watch phase, clicking a cell must not register rule_violations
      await expect(page.locator('[data-testid="memory-phase"]')).toContainText("Watch");
      await page.locator('[data-testid="memory-cell-0"]').click({ force: true });
      expect(Number(await page.locator('[data-testid="rule-violations"]').textContent())).toBe(0);

      const roundsAttr = await page.locator('[data-testid="memory-grid"]').getAttribute("data-rounds");
      expect(roundsAttr).toBeTruthy();
      const rounds = JSON.parse(roundsAttr!) as number[][];
      expect(rounds.length).toBe(3);

      // Wait for recall phase on Round 1
      await expect(page.locator('[data-testid="memory-phase"]')).toContainText("Recall", { timeout: 5000 });
      for (const idx of rounds[0]) {
        await page.locator(`[data-testid="memory-cell-${idx}"]`).click();
      }

      // Round 2: wait for Recall, make 1 deliberate wrong click, then complete Round 2
      await expect(page.locator('[data-testid="memory-round-badge"]')).toContainText("Round 2 / 3");
      await expect(page.locator('[data-testid="memory-phase"]')).toContainText("Recall", { timeout: 5000 });
      const wrongIdx = Array.from({ length: 16 }, (_, i) => i).find((i) => i !== rounds[1][0])!;
      await page.locator(`[data-testid="memory-cell-${wrongIdx}"]`).click();
      expect(Number(await page.locator('[data-testid="rule-violations"]').textContent())).toBeGreaterThanOrEqual(1);

      await expect(page.locator('[data-testid="memory-phase"]')).toContainText("Recall", { timeout: 5000 });
      for (const idx of rounds[1]) {
        await page.locator(`[data-testid="memory-cell-${idx}"]`).click();
      }

      // Round 3
      await expect(page.locator('[data-testid="memory-round-badge"]')).toContainText("Round 3 / 3");
      await expect(page.locator('[data-testid="memory-phase"]')).toContainText("Recall", { timeout: 5000 });
      for (const idx of rounds[2]) {
        await page.locator(`[data-testid="memory-cell-${idx}"]`).click();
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
