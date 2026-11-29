import { chooseJourney, expect, test } from "./fixtures.js";

test("search, add a night stopover at a transfer station, see the timeline", async ({
  page,
}) => {
  await page.goto("/");
  await chooseJourney(page);
  await page.getByRole("button", { name: "Chercher les trains" }).click();

  const firstSegment = page.locator(".seg").first();
  await expect(firstSegment.locator(".it")).toHaveCount(2);
  await expect(firstSegment.locator(".it.sel .chips")).toContainText("Fast");
  await expect(page.locator("#frise")).toBeVisible();

  await firstSegment
    .locator(".it.sel .stopline")
    .getByRole("button", { name: "Étape ici" })
    .first()
    .click();

  await expect(page.locator(".seg")).toHaveCount(2);
  await expect(page.getByLabel("Ville étape")).toHaveValue("Gamma Junction");
  await expect(page.locator("#frise")).toContainText("Nuit");
  // Emissions compared on one line.
  await expect(page.locator("#frise .carbon")).toContainText("en train");
  await expect(page.locator("#frise")).toContainText("Gamma Junction");
});

test("station suggestions ask Transitous for rail stops only", async ({
  page,
}) => {
  await page.goto("/");
  const geocodeRequest = page.waitForRequest(
    (request) =>
      request.url().includes("/geocode") && request.url().includes("type=STOP"),
  );
  await page.getByLabel("Gare de départ").fill("Alpha");
  const geocodeUrl = new URL((await geocodeRequest).url());
  expect(geocodeUrl.searchParams.get("type")).toBe("STOP");
  expect(geocodeUrl.searchParams.get("mode")).toBe(
    "HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_RAIL,SUBURBAN",
  );
  const suggestions = page.getByRole("listbox");
  await expect(suggestions.getByRole("option")).toHaveCount(1);
  await suggestions.getByRole("option", { name: /Alpha Central/ }).click();
  await expect(page.getByLabel("Gare de départ")).toHaveValue("Alpha Central");
});

test("a shared link restores the journey", async ({ page }) => {
  await page.goto("/");
  await chooseJourney(page);
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  await expect(page.locator("#frise")).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copier le lien" }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("?v=");

  await page.goto(new URL(link).pathname + new URL(link).search);
  await expect(page.getByLabel("Gare d'arrivée")).toHaveValue("Omega Terminus");
  await expect(page.locator(".seg .it")).toHaveCount(2);
});

test("a tampered share link is rejected without running its content", async ({
  page,
}) => {
  /** @type {string[]} */
  const dialogs = [];
  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  const journey = {
    v: 1,
    points: [
      { id: "a", name: "Alpha", lat: 45, lon: 5 },
      { id: "s", name: "Stop", lat: 46, lon: 6 },
      { id: "b", name: "Beta", lat: 47, lon: 7 },
    ],
    stays: [{ type: "nuit", dep: '"><img src=x onerror=alert(1)>' }],
    date: "2026-12-08",
    time: "07:00",
  };
  const encoded = Buffer.from(JSON.stringify(journey)).toString("base64url");
  await page.goto("/?v=" + encoded);
  await expect(page.locator("#status")).toContainText("illisible");
  await expect(page.locator("img[src=x]")).toHaveCount(0);
  expect(dialogs).toEqual([]);
});

test("a city with several stations can be chosen as 'all stations'", async ({
  page,
}) => {
  /** @type {string[]} */
  const origins = [];
  let mapSearches = 0;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/plan"))
      origins.push(url.searchParams.get("fromPlace") ?? "");
    if (url.pathname.endsWith("/map/stops")) mapSearches++;
  });
  await page.goto("/");
  await page.getByLabel("Gare de départ").fill("Testville");
  const suggestions = page.getByRole("listbox");
  await expect(suggestions.getByRole("option").first()).toContainText(
    "Testville (toutes gares)",
  );
  // Each suggestion says whether it is a city or a station.
  await expect(suggestions.getByRole("option").first()).toContainText("Ville");
  // The city's own stations come next (map search), not only those found by name.
  await expect(suggestions.getByRole("option").nth(4)).toContainText(
    "Testville West",
  );
  await expect(suggestions.getByRole("option").nth(4)).toContainText("Gare");
  await suggestions.getByRole("option").first().click();

  // The full list comes from the map search: main-line stations only, platforms merged.
  await expect(page.locator(".city-stations")).toContainText("4 gares");
  await expect(page.locator(".city-stations")).toContainText("Testville West");
  await expect(page.locator(".city-stations")).not.toContainText("Market");
  expect(mapSearches).toBe(1);

  await page.getByLabel("Gare d'arrivée").fill("Omega");
  await suggestions.getByRole("option", { name: "Omega Terminus" }).click();
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  await expect(page.locator("#frise")).toBeVisible();
  expect(origins.sort()).toEqual([
    "testville-East",
    "testville-North",
    "testville-South",
    "testville-West",
  ]);
  await expect(page.locator(".seg .it .stations").first()).toContainText(
    "Station testville-",
  );
});

test("a town found by its usual name is offered with its stations", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Gare de départ").fill("Rome");
  const suggestions = page.getByRole("listbox");
  await expect(suggestions.getByRole("option").first()).toContainText(
    "Rome (toutes gares)",
  );
  await expect(suggestions.getByRole("option").nth(1)).toContainText(
    "Testville North",
  );
  await suggestions.getByRole("option").first().click();
  await expect(page.locator(".city-stations")).toContainText("4 gares");
});

test.describe("with the location allowed", () => {
  test.use({
    permissions: ["geolocation"],
    geolocation: { latitude: 48.001, longitude: 2 },
  });

  test("the locate button fills the field with the nearest station", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: "Utiliser ma position" })
      .first()
      .click();
    await expect(page.getByLabel("Gare de départ")).toHaveValue(
      "Testville South",
    );
  });
});

test("a refused location gives a clear message", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Utiliser ma position" })
    .first()
    .click();
  await expect(page.locator("#status")).toContainText(
    "Votre position n'est pas disponible",
  );
});

test("a point picked on the map gives its nearest station", async ({
  page,
}) => {
  /** @type {string[]} */
  const mapSearches = [];
  page.on("request", (request) => {
    if (request.url().includes("/map/stops")) mapSearches.push(request.url());
  });
  await page.goto("/");
  const map = page.locator("#map");

  await map.click({ position: { x: 120, y: 120 } });
  // Nothing is asked before a choice: a stray tap costs no request.
  await expect(
    page.getByRole("button", { name: "Partir d'ici" }),
  ).toBeVisible();
  expect(mapSearches).toEqual([]);
  await page.getByRole("button", { name: "Partir d'ici" }).click();
  await expect(page.getByLabel("Gare de départ")).toHaveValue(
    "Testville North",
  );
  // The closed popup fades out before the map can be tapped again.
  await expect(page.locator(".map-pick")).toHaveCount(0);

  await map.click({ position: { x: 160, y: 140 } });
  await page.getByRole("button", { name: "Faire étape ici une nuit" }).click();
  await expect(page.getByLabel("Ville étape")).toHaveValue("Testville North");
  expect(mapSearches).toHaveLength(2);
});

test("the logo and the clear link start a new journey, which can be undone", async ({
  page,
}) => {
  await page.goto("/");
  const clear = page.getByRole("button", { name: "Effacer le voyage" });
  await expect(clear).toBeHidden();
  await chooseJourney(page);
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  await expect(page.locator(".seg .it").first()).toBeVisible();

  await clear.click();
  await expect(page.getByLabel("Gare de départ")).toHaveValue("");
  await expect(page.locator(".seg")).toHaveCount(0);
  await expect(clear).toBeHidden();

  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(page.getByLabel("Gare de départ")).toHaveValue("Alpha Central");
  await expect(page.locator(".seg .it").first()).toBeVisible();

  await page.getByRole("link", { name: "Escale" }).click();
  await expect(page.getByLabel("Gare d'arrivée")).toHaveValue("");
  await expect(page).toHaveURL(/\/$/);
});

test("a Japanese station is named in the app's language, with its original name", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Gare de départ").fill("王子");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /Ōji \(王子\)/ })
    .click();
  await expect(page.getByLabel("Gare de départ")).toHaveValue("Ōji (王子)");

  // Its trains and stations read in French too, the original kept for station boards.
  await page.getByLabel("Gare d'arrivée").fill("Omega");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /Omega Terminus/ })
    .click();
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  const result = page.locator(".seg .it").first();
  await expect(result).toContainText("Express limité Azusa (特急あずさ) 5");
  await expect(result).toContainText("Shinjuku (新宿)");
});

test("a Cyrillic station is spelled in Latin letters, with its original name", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Gare de départ").fill("Київ");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /Kyiv-Pasazhyrskyi/ })
    .click();
  await expect(page.getByLabel("Gare de départ")).toHaveValue(
    "Kyiv-Pasazhyrskyi (Київ-Пасажирський)",
  );
});

test("the journey can be added to a calendar as an .ics file", async ({
  page,
}) => {
  await page.goto("/");
  await chooseJourney(page);
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  await expect(page.locator("#frise")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ajouter à l'agenda" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^escale-\d{4}-\d{2}-\d{2}\.ics$/);
  const stream = await file.createReadStream();
  let ics = "";
  for await (const chunk of stream) ics += chunk;
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toContain("SUMMARY:Fast 100 · Station alpha → Gamma Junction");
});

test("Korean trains, operators and stations read in Latin letters", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Gare de départ").fill("서울");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /Séoul \(서울\)/ })
    .click();
  await page.getByLabel("Gare d'arrivée").fill("Omega");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /Omega Terminus/ })
    .click();
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  const result = page.locator(".seg .it").first();
  await expect(result).toContainText("KTX-Sancheon 317 (KTX-산천 317)");
  await expect(result).toContainText("Korail");
  // Not in the dictionary: spelled with the Revised Romanization.
  await expect(result).toContainText("Byeollae (별래)");
});

test("a saved journey shows its trains when timetables are out of reach", async ({
  page,
}) => {
  await page.goto("/");
  await chooseJourney(page);
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  await expect(page.locator("#frise")).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer ce voyage" }).click();

  // Timetables now fail, as offline or when the service is down.
  await page.route("https://api.transitous.org/api/v5/plan**", (route) =>
    route.abort(),
  );
  await page.reload();
  await page.locator("#saved").getByRole("button").first().click();
  await expect(page.locator("#status")).toContainText("Hors ligne");
  await expect(page.locator(".seg .it").first()).toContainText("Fast");
  await expect(page.locator("#frise")).toBeVisible();
});

test("the operator's name links to its ticket office", async ({ page }) => {
  await page.goto("/");
  await chooseJourney(page);
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  const link = page
    .locator(".seg .it.sel")
    .first()
    .getByRole("link", { name: /SNCF VOYAGEURS/ });
  await expect(link).toHaveAttribute("href", "https://www.sncf-connect.com/");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("a night on the platform suggests a night in town instead", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Gare de départ").fill("Nightville");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /Nightville/ })
    .click();
  await page.getByLabel("Gare d'arrivée").fill("Omega");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /Omega Terminus/ })
    .click();
  await page.getByRole("button", { name: "Chercher les trains" }).click();
  const wait = page.locator(".seg .it .wait").first();
  await expect(wait).toContainText("Nuit sur le quai à Gamma Junction");
  await wait.getByRole("button", { name: "Passer la nuit ici" }).click();
  await expect(page.getByLabel("Ville étape")).toHaveValue("Gamma Junction");
});

test("favourite and recent stations are offered in an empty field", async ({
  page,
}) => {
  await page.goto("/");
  await chooseJourney(page);
  // Alpha Central, chosen first, becomes a favourite.
  await page
    .getByRole("button", { name: "Ajouter aux favoris" })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Retirer des favoris" }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  await page.getByLabel("Gare de départ").focus();
  const options = page.getByRole("listbox").getByRole("option");
  await expect(options.first()).toContainText("Alpha Central");
  await expect(options.first()).toContainText("Favori");
  await expect(options.nth(1)).toContainText("Omega Terminus");
  await expect(options.nth(1)).toContainText("Récente");
  await options.nth(1).click();
  await expect(page.getByLabel("Gare de départ")).toHaveValue("Omega Terminus");
});

test("a stopover with two possible cities keeps the better one, the other a tap away", async ({
  page,
}) => {
  /** @type {string[]} */
  const searches = [];
  page.on("request", (request) => {
    if (request.url().includes("/plan")) searches.push(request.url());
  });
  await page.goto("/");
  await chooseJourney(page);
  await page.getByRole("button", { name: /Ajouter une étape/ }).click();
  await page.getByLabel("Ville étape").fill("Testville");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /^Testville South/ })
    .first()
    .click();
  await page.getByRole("button", { name: "＋ autre ville" }).click();
  await page.getByLabel("Autre ville possible").fill("Testville");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: /^Testville North/ })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Retirer Testville North" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Chercher les trains" }).click();
  const note = page.locator(".choice-note");
  await expect(note).toContainText("Étape retenue");
  // Both cities searched to the destination: 2 cities × 2 segments.
  expect(searches).toHaveLength(4);

  const other = note.getByRole("button", { name: /^Choisir Testville/ });
  const otherName = (await other.textContent())?.replace("Choisir ", "") ?? "";
  await other.click();
  await expect(page.getByLabel("Ville étape")).toHaveValue(otherName);
  // Switching uses the answers already there.
  expect(searches).toHaveLength(4);
});
