import { expect, test } from "@playwright/test";

type Control = { signedIn?: boolean; role?: "owner" | "manager" | "editor" };

const control = (change: Control) => fetch("http://localhost:8199/control", { method: "PUT", body: JSON.stringify(change) });

test.beforeEach(() => control({}));
test.afterAll(() => control({}));

test("signing in to the admin panel asks for the code after the password", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("admin@example.com");
  await page.getByLabel("Password").fill("a long password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Code").fill("123456");
  await control({ signedIn: true });
  const [sent] = await Promise.all([
    page.waitForRequest("**/api/auth/login/code"),
    page.getByRole("button", { name: "Sign in" }).click(),
  ]);
  expect(sent.postDataJSON()).toEqual({ token: "password-was-right", code: "123456" });
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
});

test("the menu shows only what a role may open", async ({ page }) => {
  await control({ signedIn: true, role: "editor" });
  await page.goto("/admin/courses");
  const menu = page.getByRole("navigation", { name: "Admin" });
  await expect(menu.getByRole("link", { name: "Gallery" })).toBeVisible();
  for (const name of ["Students", "Payments", "Admin accounts", "Activity log"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  await page.goto("/admin/students");
  await expect(page.getByRole("heading", { name: "Your role doesn't include this page" })).toBeVisible();

  await control({ signedIn: true, role: "manager" });
  await page.goto("/admin/students");
  await expect(page.getByRole("link", { name: "Test Student" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Admin accounts" })).toHaveCount(0);
});

test("the admin menu opens and closes on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await control({ signedIn: true });
  await page.goto("/admin");
  const link = page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Students", exact: true });
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  await expect(link).toBeHidden();
  await page.getByRole("button", { name: "Menu" }).click();
  await link.click();
  await expect(page.getByRole("heading", { name: "Students", level: 1 })).toBeVisible();
  await expect(link).toBeHidden();
});

test("an owner's link lets an admin choose a password", async ({ page }) => {
  await page.goto("/admin/set-password#the-token");
  await page.getByLabel("New password", { exact: true }).fill("a long password");
  await page.getByLabel("New password again").fill("another password");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("The two passwords are not the same.")).toBeVisible();
  await page.getByLabel("New password again").fill("a long password");
  const [sent] = await Promise.all([
    page.waitForRequest("**/api/auth/set-password"),
    page.getByRole("button", { name: "Save password" }).click(),
  ]);
  expect(sent.postDataJSON()).toEqual({ token: "the-token", password: "a long password" });
  await expect(page.getByRole("link", { name: "Sign in with it" })).toBeVisible();
});

test("a student confirms an email address with one press, not by opening the page", async ({ page }) => {
  let sent = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/students/confirm-email")) sent += 1;
  });
  await page.goto("/account/confirm-email#the-token");
  await expect(page.getByRole("heading", { name: "Confirm your email" })).toBeVisible();
  expect(sent).toBe(0);
  await page.getByRole("button", { name: "Confirm my email" }).click();
  await expect(page.getByText("Your account now uses new@example.com.")).toBeVisible();
  expect(sent).toBe(1);
});

test("a student deletes the account after typing the password", async ({ page }) => {
  await control({ signedIn: true });
  await page.goto("/account");
  await page.getByRole("link", { name: "My details" }).click();
  await page.getByRole("button", { name: "Delete my account…" }).click();
  const form = page.getByRole("region", { name: "Delete my account" });
  await form.getByLabel("Your current password").fill("a long password");
  const [sent] = await Promise.all([
    page.waitForRequest("**/api/students/me/delete"),
    form.getByRole("button", { name: "Delete for good" }).click(),
  ]);
  expect(sent.postDataJSON()).toEqual({ password: "a long password" });
  await expect(page.getByRole("heading", { name: "Your account was deleted" })).toBeVisible();
});

test("the student's details need a sign-in first", async ({ page }) => {
  await page.goto("/hi/account/profile");
  await expect(page).toHaveURL(/\/hi\/account\?next=/);
  await expect(page.getByLabel("पासवर्ड")).toBeVisible();
});

test("the home page opens in the language a visitor chose", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Language/ }).click();
  await page.getByRole("link", { name: "हिन्दी" }).click();
  await expect(page).toHaveURL(/\/hi$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/hi$/);
  // A shared link opens in its own language.
  await page.goto("/about");
  await expect(page).toHaveURL(/\/about$/);
  await page.goto("/hi");
  await page.getByRole("button", { name: /हिन्दी/ }).click();
  await page.getByRole("link", { name: "English", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-IN");
  await page.goto("/");
  await expect(page).not.toHaveURL(/\/hi$/);
});

test("admin lists can be searched", async ({ page }) => {
  await control({ signedIn: true });
  for (const [path, right, item] of [
    ["/admin/courses", "computer", "Computer basics"],
    ["/admin/team", "mentor", "A. Teacher"],
    ["/admin/gallery", "photo 7", "Photo 7"],
  ]) {
    await page.goto(path);
    await expect(page.getByText(item)).toBeVisible();
    await page.getByRole("searchbox").fill("nothing like this");
    await expect(page.getByText(item)).toHaveCount(0);
    await page.getByRole("searchbox").fill(right);
    await expect(page.getByText(item)).toBeVisible();
  }
});
