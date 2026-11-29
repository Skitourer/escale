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
