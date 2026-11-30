import { test, expect, type ConsoleMessage, type Page } from "@playwright/test";
import { registerAgent } from "./helpers";

// Smoke + flow suite for the employee app. Selectors use roles and visible Arabic text.
// Every test fails on console errors and on any 5xx response.

function watch(page: Page) {
  const errors: string[] = [];
  page.on("console", (m: ConsoleMessage) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(`PAGEERROR ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 500) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  return errors;
}

test.describe("F01 first run", () => {
  test("registration screen renders in Arabic RTL with no errors", async ({ page }) => {
    const errors = watch(page);
    const response = await page.goto("./");
    expect(response?.status()).toBeLessThan(500);
    await expect(page.getByRole("heading", { name: "ابدأ رحلتك" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByLabel("الاسم", { exact: true })).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("logo asset loads", async ({ request, baseURL }) => {
    const res = await request.get(new URL("logo-full.png", baseURL).toString());
    expect(res.status()).toBe(200);
  });

  test("agent registration reaches the review step and confirms", async ({ page }) => {
    const errors = watch(page);
    await registerAgent(page);
    // After confirming, the app leaves onboarding and shows the bottom navigation.
    await expect(page.getByRole("link", { name: "التارجت", exact: true })).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });
});

test.describe("F02-F07 after registration", () => {
  test.beforeEach(async ({ page }) => {
    await registerAgent(page);
    await expect(page.getByRole("link", { name: "التارجت", exact: true })).toBeVisible();
  });

  const tabs: { name: string; url: RegExp; flow: string }[] = [
    { name: "التارجت", url: /\/target\/?(\?.*)?$/, flow: "F02" },
    { name: "تسجيل", url: /\/log\/?(\?.*)?$/, flow: "F03" },
    { name: "المرجع", url: /\/wiki\/?(\?.*)?$/, flow: "F05" },
    { name: "المزيد", url: /\/more\/?(\?.*)?$/, flow: "F07" },
    { name: "الرئيسية", url: /\/home\/?(\?.*)?$/, flow: "F04" },
  ];

  for (const tab of tabs) {
    test(`${tab.flow}: bottom tab "${tab.name}" opens its screen with no errors`, async ({ page }) => {
      const errors = watch(page);
      await page.getByRole("link", { name: tab.name, exact: true }).click();
      await expect(page).toHaveURL(tab.url);
      await page.waitForLoadState("networkidle");
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }
});
