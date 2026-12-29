import { expect, test, type Page } from "@playwright/test";

const member = (page: Page) => page.getByRole("listitem").filter({ hasText: "B. Trainer" });

test("a team member opens in a pop-up and closes again", async ({ page }) => {
  await page.goto("/");
  const popup = page.getByRole("dialog", { name: "B. Trainer" });
  await member(page).hover();
  await expect(popup).toBeHidden();

  // Anywhere on the card, here the photo.
  await member(page).click({ position: { x: 60, y: 60 } });
  await expect(popup).toBeVisible();
  await expect(popup).toContainText("Lead Trainer");
  await expect(popup).toContainText("The end.");
  await popup.getByRole("button", { name: "Close" }).click();
  await expect(popup).toBeHidden();

  // From the keyboard.
  const button = member(page).getByRole("button", { name: "Read more: B. Trainer" });
  await button.press("Enter");
  await expect(popup).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  await expect(button).toBeFocused();

  // And by clicking the page around it.
  await button.click();
  await page.mouse.click(5, 5);
  await expect(popup).toBeHidden();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the pop-up fits the screen and closes with a tap", async ({ page }) => {
    await page.goto("/about");
    await member(page).locator("h3").scrollIntoViewIfNeeded();
    await member(page).getByRole("button").tap();
    const popup = page.getByRole("dialog", { name: "B. Trainer" });
    await expect(popup).toBeVisible();
    const box = (await popup.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.height).toBeLessThanOrEqual(844);
    await popup.getByRole("button", { name: "Close" }).tap();
    await expect(popup).toBeHidden();
  });
});
