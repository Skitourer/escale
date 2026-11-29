import { chooseJourney, expect, test } from "./fixtures.js";

test.describe("browser in German", () => {
  test.use({ locale: "de-DE" });

  test("the interface follows the browser language", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(
      page.getByRole("button", { name: "Züge suchen" }),
    ).toBeVisible();
    await expect(page.getByLabel("Abfahrtsbahnhof")).toHaveValue("");
  });
});

test.describe("browser in Japanese (not offered)", () => {
  test.use({ locale: "ja-JP" });

  test("falls back to English", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Find trains" }),
    ).toBeVisible();
  });
});

test("switching to Arabic turns the page right-to-left and is remembered", async ({
  page,
}) => {
  await page.goto("/");
  await chooseJourney(page);
  await page.getByLabel("Langue").selectOption("ar");

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("button", { name: "البحث عن القطارات" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "البحث عن القطارات" }).click();
  await expect(page.locator("#frise")).toContainText("رحلتك");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
});

test("every language shows translated texts, never translation keys", async ({
  page,
}) => {
  await page.goto("/");
  // A journey, so that every language shows results and the timeline.
  await chooseJourney(page);
  const options = page.locator("#language option");
  await expect(options).toHaveCount(15);
  const codes = await options.evaluateAll((elements) =>
    elements.map((element) => /** @type {HTMLOptionElement} */ (element).value),
  );
  const translationKey =
    /\b(app|route|stay|departure|options|actions|status|errors|results|timeline|share|saved|duration|mode|map|language|common|suggest|coverage|about|trainTypes|modules)\.[a-zA-Z]/;
  for (const code of codes) {
    await page.locator("#language").selectOption(code);
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    await page.locator("#search").click();
    await expect(page.locator("#frise")).toBeVisible();
    await page.getByRole("button", { name: /./ }).first().waitFor();
    expect(await page.locator("#panel").innerText(), code).not.toMatch(
      translationKey,
    );
  }
});
