import { expect, test, type Page } from "@playwright/test";

const control = (change: object) => fetch("http://localhost:8199/control", { method: "PUT", body: JSON.stringify(change) });

test.beforeEach(() => control({}));
test.afterAll(() => control({}));

/** Everything the page's own security rules stopped. */
async function watchBlocked(page: Page): Promise<string[]> {
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) blocked.push(message.text());
  });
  return blocked;
}

test("pages carry protective headers", async ({ request }) => {
  for (const path of ["/", "/hi/courses", "/admin/login", "/api/health"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["strict-transport-security"]).toBeTruthy();
    expect(headers["referrer-policy"]).toBeTruthy();
    expect(headers["x-powered-by"]).toBeUndefined();
  }
});

test("the security rules let the site itself work", async ({ page }) => {
  const blocked = await watchBlocked(page);
  await control({ signedIn: true });
  for (const path of ["/", "/courses/computer-basics", "/gallery", "/account", "/account/receipts/1", "/admin/payments"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(blocked).toEqual([]);
});

for (const { next, lands } of [
  { next: "/courses/computer-basics", lands: "/courses/computer-basics" },
  { next: "/\\evil.example/x", lands: "/account" },
  { next: "/\t/evil.example/x", lands: "/account" },
  { next: "/.//evil.example/x", lands: "/account" },
  { next: "//evil.example/x", lands: "/account" },
  { next: "https://evil.example/x", lands: "/account" },
]) {
  test(`signing in with next=${JSON.stringify(next)} stays on the site`, async ({ page }) => {
    let left = false;
    await page.route("**://evil.example/**", (route) => {
      left = true;
      return route.fulfill({ body: "elsewhere" });
    });
    await page.route("**/api/students/login", (route) =>
      route.fulfill({ json: { id: 1, name: "Test Student", email: "student@example.com" } }),
    );
    await page.goto(`/account?next=${encodeURIComponent(next)}`);
    await page.fill("#student-email", "student@example.com");
    await page.fill("#student-password", "a-long-password");
    await control({ signedIn: true });
    await page.click("main form button[type=submit]");
    if (lands === "/account") await expect(page.getByText("My courses").first()).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === lands && url.port === "3199");
    expect(left).toBe(false);
  });
}
