/** Accessibility audit with axe: WCAG 2.1 levels A and AA, on the main screens. */
import AxeBuilder from "@axe-core/playwright";
import { chooseJourney, expect, test } from "./fixtures.js";

/** @param {import("@playwright/test").Page} page */
async function violations(page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(" "))
        .join(" | ")}`,
  );
}

for (const colorScheme of /** @type {const} */ (["light", "dark"])) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test("the empty journey has no accessibility violation", async ({
      page,
    }) => {
      await page.goto("/");
      expect(await violations(page)).toEqual([]);
    });

    test("results and timeline have no accessibility violation", async ({
      page,
    }) => {
      await page.goto("/");
      await chooseJourney(page);
      await page.getByRole("button", { name: "Chercher les trains" }).click();
      await expect(page.locator("#frise")).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  });
}

test.describe("right to left", () => {
  test.use({ locale: "ar" });

  test("the Arabic interface has no accessibility violation", async ({
    page,
  }) => {
    await page.goto("/");
    expect(await violations(page)).toEqual([]);
  });
});

test("the about and covered countries boxes have no accessibility violation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "À propos et crédits" }).click();
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Pays couverts" }).click();
  await expect(page.locator("#coverageList")).toContainText("France");
  expect(await violations(page)).toEqual([]);
});

test("the search options, with an avoided operator, have no accessibility violation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Options de recherche").click();
  await page.getByLabel("Éviter des opérateurs").fill("FlixTrain");
  await page.getByLabel("Éviter des opérateurs").press("Enter");
  expect(await violations(page)).toEqual([]);
});
