import { expect, test, type Page } from "@playwright/test";

type Control = { down?: boolean; slow?: number; signedIn?: boolean; empty?: boolean };

const control = (change: Control) => fetch("http://localhost:8199/control", { method: "PUT", body: JSON.stringify(change) });

test.beforeEach(() => control({}));
test.afterAll(() => control({}));

/** Records how far things jump while the page loads: the browser's own layout shift score. */
async function watchShifts(page: Page) {
  await page.addInitScript(() => {
    const seen = window as unknown as { shift: number };
    seen.shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[]) seen.shift += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
}
const shifts = (page: Page) => page.evaluate(() => (window as unknown as { shift: number }).shift);

const skeleton = (page: Page) => page.locator("[data-skeleton]").first();

for (const { path, ready } of [
  { path: "/account", ready: "My courses" },
  { path: "/courses/computer-basics/learn", ready: "Lecture 1" },
  { path: "/account/receipts/1", ready: "HO-0001" },
  { path: "/account/profile", ready: "Delete my account" },
  { path: "/admin", ready: "Latest payments" },
  { path: "/admin/students", ready: "Test Student" },
  { path: "/admin/students/1", ready: "Correct their details" },
  { path: "/admin/admins", ready: "This is you" },
  { path: "/admin/activity", ready: "Signed in" },
  { path: "/admin/visits", ready: "Most viewed pages" },
  { path: "/admin/courses", ready: "Computer basics" },
  { path: "/admin/payments", ready: "HO-0001" },
  { path: "/admin/gallery", ready: "Photo 9" },
  { path: "/admin/albums", ready: "Day one" },
  { path: "/admin/team", ready: "A. Teacher" },
]) {
  for (const width of [1280, 390]) {
    test(`${path} shows its shape while loading and doesn't jump, ${width} px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await watchShifts(page);
      await control({ signedIn: true, slow: 400 });
      await page.goto(path);
      await expect(skeleton(page)).toBeAttached();
      await expect(page.getByText(ready).first()).toBeVisible();
      await expect(page.locator("[data-skeleton]")).toHaveCount(0);
      // 0.1 is the most Google calls good.
      const shift = await shifts(page);
      test.info().annotations.push({ type: "layout shift", description: shift.toFixed(3) });
      expect(shift).toBeLessThan(0.1);
    });
  }
}

test("a page that is put together on the server sends its shape first", async ({ page }) => {
  await control({ slow: 1500 });
  await page.goto("/gallery/albums/day-one", { waitUntil: "commit" });
  await expect(skeleton(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Day one" })).toBeVisible();
  await expect(page.locator("[data-skeleton]")).toHaveCount(0);
});

test("a signed-in student sees an outage, not the sign-in form, and can try again", async ({ page }) => {
  await control({ down: true, signedIn: true });
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "This isn't loading right now" })).toBeVisible();
  await expect(page.getByLabel("Password")).toHaveCount(0);
  await control({ signedIn: true });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Computer basics").first()).toBeVisible();
});

test("a visitor who isn't signed in still gets the sign-in form", async ({ page }) => {
  await page.goto("/account");
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("the join button offers a retry in an outage", async ({ page }) => {
  await page.goto("/courses/computer-basics");
  await expect(page.getByRole("link", { name: "Sign in to join" })).toBeVisible();
  await control({ down: true, signedIn: true });
  await page.reload();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await control({ signedIn: true });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: "Start learning" })).toBeVisible();
});

test("a page that can't load is an error with a retry, and a missing page is a 404", async ({ page }) => {
  await page.goto("/courses/never-seen");
  await expect(page.getByRole("heading", { name: "We couldn't find that page." })).toBeVisible();

  await control({ down: true });
  await page.goto("/certificates/HO-NEVER-ASKED");
  await expect(page.getByRole("heading", { name: "This isn't loading right now" })).toBeVisible();
  await control({});
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "We couldn't find that certificate." })).toBeVisible();
});

for (const [language, title] of Object.entries({
  hi: "यह अभी लोड नहीं हो रहा है",
  ta: "இது இப்போது ஏற்றப்படவில்லை",
  ml: "ഇത് ഇപ്പോൾ ലോഡ് ആകുന്നില്ല",
  kn: "ಇದು ಈಗ ಲೋಡ್ ಆಗುತ್ತಿಲ್ಲ",
})) {
  test(`the error page speaks the page's language: ${language}`, async ({ page }) => {
    await control({ down: true });
    await page.goto(`/${language}/certificates/HO-${language}`);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  });
}

for (const path of ["/admin", "/admin/students", "/admin/admins", "/admin/activity", "/admin/courses", "/admin/payments", "/admin/gallery", "/admin/albums", "/admin/team", "/admin/applications", "/admin/jobs", "/admin/visits", "/admin/site-images", "/admin/gallery/categories"]) {
  test(`${path} can be tried again after an outage`, async ({ page }) => {
    await control({ signedIn: true });
    await page.route("**/api/admin/**", (route) => route.abort());
    await page.goto(path);
    const alert = page.locator("main").getByRole("alert").first();
    await expect(alert).toContainText("Can't reach the server");
    await page.unrouteAll();
    await alert.getByRole("button", { name: "Try again" }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    await expect(page.locator("[data-skeleton]")).toHaveCount(0);
  });
}

test("empty lists say so", async ({ page }) => {
  await control({ signedIn: true, empty: true });
  for (const [path, text] of [
    ["/account", "You haven't joined a course yet"],
    ["/admin/students", "No students yet"],
    ["/admin/activity", "No activity yet"],
    ["/admin/courses", "No courses yet"],
    ["/admin/gallery", "No photos yet"],
    ["/admin/albums", "No albums yet"],
    ["/admin/team", "No team members yet"],
    ["/admin/payments", "No payments yet"],
    ["/admin/applications", "Nothing here yet"],
    ["/admin/gallery/categories", "No categories yet"],
    ["/admin/jobs", "No failed jobs"],
  ]) {
    await page.goto(path);
    await expect(page.getByText(text)).toBeVisible();
  }
});

test("the admin panel offers a retry when it can't tell who is signed in", async ({ page }) => {
  await control({ down: true, signedIn: true });
  await page.goto("/admin/courses");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await control({ signedIn: true });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Computer basics")).toBeVisible();
});

test("the last good copy of a page stays up during an outage", async ({ request, page }) => {
  test.setTimeout(120_000);
  // Pages are reused for a minute. Wait until this one is due to be made again.
  await control({ down: true });
  let stale = 0;
  await expect
    .poll(
      async () => {
        const response = await request.get("/courses");
        if (response.headers()["x-nextjs-cache"] === "STALE") stale += 1;
        return stale;
      },
      { timeout: 90_000, intervals: [2000] },
    )
    .toBeGreaterThan(1);
  await page.goto("/courses");
  await expect(page.getByText("Computer basics")).toBeVisible();
});
