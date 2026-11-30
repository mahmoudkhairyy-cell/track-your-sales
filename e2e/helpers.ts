import { expect, type Page } from "@playwright/test";

export const TEST_NAME = "QA Tester";
export const TEST_BRANCH_QUERY = "OB. Hagar";
export const TEST_BRANCH = "OB. Hagar Elnawatya";
export const TEST_AREA_QUERY = "Abd Elrahman";
export const TEST_AREA = "Abd Elrahman Mahmoud";

/** Registers an employee (agent role) through the real onboarding form. */
export async function registerAgent(page: Page) {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "ابدأ رحلتك" })).toBeVisible();
  await page.getByRole("button", { name: "موظف", exact: true }).click();
  await page.getByLabel("الاسم", { exact: true }).fill(TEST_NAME);
  await page.getByLabel("اسم الفرع", { exact: true }).fill(TEST_BRANCH_QUERY);
  await page.getByRole("button", { name: TEST_BRANCH, exact: true }).click();
  await page.getByLabel("مدير المنطقة (الأريا مانجر)", { exact: true }).fill(TEST_AREA_QUERY);
  await page.getByRole("button", { name: TEST_AREA, exact: true }).click();
  await page.getByRole("button", { name: "كمّل", exact: true }).click();
  await expect(page.getByRole("heading", { name: "راجع بياناتك" })).toBeVisible();
  await page.getByRole("button", { name: "✅ موافق" }).click();
}
