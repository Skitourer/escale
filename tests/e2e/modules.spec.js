import { chooseJourney, expect, test } from "./fixtures.js";

/**
 * Records the plan requests sent to the (fake) Transitous API.
 * @param {import("@playwright/test").Page} page
 */
function recordPlanRequests(page) {
  /** @type {URL[]} */
  const requests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/plan")) requests.push(url);
  });
  return requests;
}

test("options are hidden until opened, and nothing is on by default", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByLabel("Vélo")).toBeHidden();
  await expect(page.locator("#activeModules")).toBeHidden();
});

test("reduced mobility: wheelchair routing, 30 min transfers, warning, remembered", async ({
  page,
}) => {
  const requests = recordPlanRequests(page);
  await page.goto("/");
  await chooseJourney(page);
  await page.getByText("Options de recherche").click();
  await page.getByLabel("Mobilité réduite").check();

  await expect(page.locator("#minTransfer")).toHaveValue("30");
  await expect(page.locator("#activeModules")).toContainText(
    "Mobilité réduite",
  );

  await page.getByRole("button", { name: "Chercher les trains" }).click();
  await expect(page.locator(".seg .it").first()).toContainText(
    "non accessible en fauteuil",
  );
  expect(requests.at(-1)?.searchParams.get("pedestrianProfile")).toBe(
    "WHEELCHAIR",
  );
  expect(requests.at(-1)?.searchParams.get("minTransferTime")).toBe("30");

  await page.reload();
  await expect(page.locator("#activeModules")).toContainText(
    "Mobilité réduite",
  );
  await expect(page.locator("#minTransfer")).toHaveValue("30");
});

test("bike: every train shown and flagged, refused ones avoided by default", async ({
  page,
}) => {
  const requests = recordPlanRequests(page);
  await page.goto("/");
  await chooseJourney(page);
  await page.getByText("Options de recherche").click();
  await page.getByLabel("Vélo").check();
  await expect(page.locator("#minTransfer")).toHaveValue("15");

  await page.getByRole("button", { name: "Chercher les trains" }).click();
  await expect(page.locator("#frise")).toBeVisible();
  expect(requests.at(-1)?.searchParams.has("requireBikeTransport")).toBe(false);

  const cards = page.locator(".seg").first().locator(".it");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("Fast 100 : vélo non admis");
  await expect(cards.nth(1)).toHaveClass(/sel/);
  await expect(cards.nth(1)).toContainText(
    "Vérifiez si les vélos sont acceptés dans Local 201",
  );
});

test("a transfer time typed by the user is kept when reduced mobility is turned on", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Options de recherche").click();
  await page.locator("#minTransfer").fill("45");
  await page.getByLabel("Mobilité réduite").check();
  await expect(page.locator("#minTransfer")).toHaveValue("45");
});

test("the summary chip opens the options", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Options de recherche").click();
  await page.getByLabel("Vélo").check();
  await page.getByText("Options de recherche").click();
  await expect(page.getByLabel("Vélo")).toBeHidden();
  await page.locator("#activeModules").click();
  await expect(page.getByLabel("Vélo")).toBeVisible();
});

test("avoided operators are left out, or all shown when every journey uses one", async ({
  page,
}) => {
  await page.goto("/");
  await chooseJourney(page);
  await page.getByText("Options de recherche").click();
  const field = page.getByLabel("Éviter des opérateurs");
  await field.fill("SNCF");
  await field.press("Enter");
  await expect(
    page.getByRole("button", { name: "Ne plus éviter SNCF" }),
  ).toBeVisible();
  await expect(page.locator("#activeModules")).toContainText("Sans SNCF");

  // Every fake journey starts with an SNCF train: all are shown, and the traveller told.
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  await expect(page.locator(".toast")).toContainText("opérateur évité");
  await expect(page.locator(".seg").first().locator(".it")).toHaveCount(2);

  await page.reload();
  await expect(page.locator("#activeModules")).toContainText("Sans SNCF");
});

test("night trains can be preferred, and the choice is remembered", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Options de recherche").click();
  await page.getByLabel("Trains de nuit de préférence").check();
  await expect(page.locator("#activeModules")).toContainText(
    "Trains de nuit de préférence",
  );
  await page.reload();
  await expect(page.locator("#activeModules")).toContainText(
    "Trains de nuit de préférence",
  );
});
