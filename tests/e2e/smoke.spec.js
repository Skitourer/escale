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
