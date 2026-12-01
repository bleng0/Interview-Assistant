import { expect, Page } from "@playwright/test";

export interface TargetViewport {
  name: string;
  width: number;
  height: number;
}

export const TARGET_VIEWPORTS: TargetViewport[] = [
  { name: "1080p-125pct", width: 1536, height: 864 },
  { name: "1080p-native", width: 1920, height: 1080 },
  { name: "2k-125pct", width: 2048, height: 1152 },
  { name: "2k-native", width: 2560, height: 1440 },
];

export async function assertFitsViewportWithoutClipping(
  page: Page,
  rootSelector: string,
  mustBeVisibleSelectors: string[]
): Promise<void> {
  const viewport = page.viewportSize();
  expect(viewport).not.toBeNull();
  const vw = viewport!.width;
  const vh = viewport!.height;

  const docOverflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
  }));

  expect(docOverflow.scrollWidth).toBeLessThanOrEqual(docOverflow.clientWidth + 1);
  expect(docOverflow.scrollHeight).toBeLessThanOrEqual(docOverflow.clientHeight + 1);

  const root = page.locator(rootSelector).first();
  await expect(root).toBeVisible();
  const rootBox = await root.boundingBox();
  expect(rootBox).not.toBeNull();
  expect(rootBox!.x).toBeGreaterThanOrEqual(-1);
  expect(rootBox!.y).toBeGreaterThanOrEqual(-1);
  expect(rootBox!.x + rootBox!.width).toBeLessThanOrEqual(vw + 1);
  expect(rootBox!.y + rootBox!.height).toBeLessThanOrEqual(vh + 1);

  const boxes: Array<{ selector: string; x: number; y: number; width: number; height: number }> = [];
  for (const sel of mustBeVisibleSelectors) {
    const loc = page.locator(sel).first();
    await expect(loc, `Expected ${sel} to be visible`).toBeVisible();
    const box = await loc.boundingBox();
    expect(box, `Expected ${sel} to have a bounding box`).not.toBeNull();
    expect(box!.x, `${sel} clipped on left`).toBeGreaterThanOrEqual(-1);
    expect(box!.y, `${sel} clipped on top`).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width, `${sel} clipped on right`).toBeLessThanOrEqual(vw + 1);
    expect(box!.y + box!.height, `${sel} clipped on bottom`).toBeLessThanOrEqual(vh + 1);
    boxes.push({ selector: sel, ...box! });
  }

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const overlapX = a.x < b.x + b.width - 1 && a.x + a.width - 1 > b.x;
      const overlapY = a.y < b.y + b.height - 1 && a.y + a.height - 1 > b.y;
      expect(
        overlapX && overlapY,
        `Bounding boxes overlap between ${a.selector} and ${b.selector}`
      ).toBe(false);
    }
  }
}

export async function assertNoBoxOverlap(page: Page, selector: string): Promise<void> {
  const count = await page.locator(selector).count();
  const boxes: Array<{ x: number; y: number; width: number; height: number }> = [];
  for (let i = 0; i < count; i++) {
    const box = await page.locator(selector).nth(i).boundingBox();
    if (box) boxes.push(box);
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const overlapX = a.x < b.x + b.width - 1 && a.x + a.width - 1 > b.x;
      const overlapY = a.y < b.y + b.height - 1 && a.y + a.height - 1 > b.y;
      expect(overlapX && overlapY, `Element ${i} and ${j} of ${selector} overlap`).toBe(false);
    }
  }
}
