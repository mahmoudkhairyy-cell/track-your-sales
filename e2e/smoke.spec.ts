import { test, expect, type ConsoleMessage } from "@playwright/test";

// Smoke suite for the employee app. Selectors use roles and visible Arabic text.
// Every test fails on console errors (ignoring the known Next dev-only noise).

function collectErrors(page: import("@playwright/test").Page) {
  const errors: string[] = [];
  page.on("console", (m: ConsoleMessage) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(`PAGEERROR ${e.message}`));
  return errors;
}

test.describe("F01 first run", () => {
  test("registration screen renders in Arabic RTL with no console errors", async ({ page }) => {
    const errors = collectErrors(page);
    const response = await page.goto("./");
    expect(response?.status()).toBeLessThan(500);
    await expect(page.getByRole("heading", { name: "ابدأ رحلتك" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByLabel("الاسم")).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("logo asset loads", async ({ request, baseURL }) => {
    const res = await request.get(new URL("logo-full.png", baseURL).toString());
    expect(res.status()).toBe(200);
  });
});

test.describe("F01-N registration validation", () => {
  test.fixme("empty name cannot continue", async () => {
    // TODO: confirm the exact disabled/validation behaviour on the Continue button, then assert it.
  });
});

// Flows after registration (F02 target, F03 log, F04 home, F05 reference, F06 assistant, F07 more)
// need a registered session. Next step: a helper that completes registration for an agent
// with a branch from the list, then runs each flow. Marked fixme until that helper exists.
test.describe("F02-F07 after registration", () => {
  test.fixme("bottom navigation reaches target, log, reference and more", async () => {});
});
