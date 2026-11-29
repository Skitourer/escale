import { expect, test } from "./fixtures.js";

test("the journey form loads without script errors", async ({ page }) => {
  /** @type {Error[]} */
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));

  await page.goto("/");

  await expect(page).toHaveTitle(/Escale/);
  await expect(page.locator("#map.leaflet-container")).toBeVisible();
  await expect(page.getByLabel("Gare de départ")).toBeVisible();
  await expect(page.getByLabel("Gare d'arrivée")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Chercher les trains" }),
  ).toBeEnabled();
  // The empty journey explains how to start and where stopovers come from.
  await expect(page.locator("#status")).toContainText("Étape ici");
  expect(errors).toEqual([]);
});

test("a stopover can be added and removed before searching", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByRole("button", { name: /Ajouter une étape/ }).click();
  await expect(page.getByLabel("Ville étape")).toBeFocused();

  await page.getByRole("button", { name: "Retirer cette étape" }).click();
  await expect(page.getByLabel("Ville étape")).toHaveCount(0);
});

test("the about box thanks Transitous first and closes with Escape", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "À propos et crédits" }).click();
  const dialog = page.getByRole("dialog", { name: "À propos d'Escale" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("p").first()).toContainText(
    "Escale existe grâce à Transitous",
  );
  await expect(
    dialog.getByRole("link", { name: "Transitous", exact: true }),
  ).toHaveAttribute("href", "https://transitous.org/");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("the covered countries box shows the map and the list", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pays couverts" }).click();
  const dialog = page.getByRole("dialog", { name: "Pays couverts" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("#coverageList")).toContainText("France");
  // Outlines off screen are drawn empty: check the drawing, not one country.
  await expect(dialog.locator("#coverageMap svg")).toBeVisible();
  expect(await dialog.locator("#coverageMap path").count()).toBeGreaterThan(
    100,
  );
  await expect(dialog.locator("#coverageUpdated")).toContainText(
    "Liste mise à jour le",
  );
});

test("the railway lines layer is off by default, toggles and is remembered", async ({
  page,
}) => {
  /** @type {string[]} */
  const railwayTiles = [];
  page.on("request", (request) => {
    if (request.url().includes("openrailwaymap"))
      railwayTiles.push(request.url());
  });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Voies ferrées" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(railwayTiles).toEqual([]);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => railwayTiles.length).toBeGreaterThan(0);

  await page.reload();
  await expect(
    page.getByRole("button", { name: "Voies ferrées" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("fonts come from the app itself, never from Google", async ({ page }) => {
  /** @type {string[]} */
  const fontRequests = [];
  page.on("request", (request) => {
    if (/\.woff2|fonts\.g/.test(request.url()))
      fontRequests.push(request.url());
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('16px "Inter"'))).toBe(
    true,
  );
  expect(fontRequests.length).toBeGreaterThan(0);
  expect(fontRequests.every((url) => url.includes("/fonts/"))).toBe(true);
  expect(fontRequests.some((url) => url.includes("google"))).toBe(false);
});

test("the version is shown discreetly in the page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#version")).toHaveText(/^v\d+\.\d+\.\d+$/);
});
