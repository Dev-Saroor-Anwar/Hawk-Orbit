import { expect, test } from "@playwright/test";

const member = (page: import("@playwright/test").Page) => page.getByRole("listitem").filter({ hasText: "B. Trainer" });

test("a long team description opens while the mouse is on it, without moving the page", async ({ page }) => {
  await page.goto("/");
  const text = member(page).locator("p").last();
  const button = member(page).getByRole("button");
  await text.scrollIntoViewIfNeeded();
  await expect(button).toHaveText("Read more");
  const closed = (await text.boundingBox())!.height;
  const place = (await member(page).boundingBox())!.height;

  await text.hover();
  await expect(button).toHaveText("Show less");
  expect((await text.boundingBox())!.height).toBeGreaterThan(closed * 2);
  expect((await member(page).boundingBox())!.height).toBe(place);

  await page.mouse.move(0, 0);
  await expect(button).toHaveText("Read more");
  expect((await text.boundingBox())!.height).toBe(closed);

  // And from the keyboard.
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

test("a short team description has nothing to open", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("listitem").filter({ hasText: "A. Teacher" }).getByRole("button")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a tap opens a long team description and another closes it", async ({ page }) => {
    await page.goto("/");
    const text = member(page).locator("p").last();
    const button = member(page).getByRole("button");
    await text.tap();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await text.tap();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.tap();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await button.tap();
    await expect(button).toHaveAttribute("aria-expanded", "false");
  });
});
