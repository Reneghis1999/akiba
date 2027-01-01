import { expect } from "@playwright/test";

import { ADMIN, ADMIN_SESSION, createAgent, createClient, firstSignIn, login, test } from "./helpers";

test.beforeEach(() => test.skip(!ADMIN.password, "AKIBA_ADMIN_EMAIL and AKIBA_ADMIN_PASSWORD are required"));

test("a protected page asks to sign in, then opens where it was asked", async ({ page }) => {
  await page.goto("/dashboard/transactions?type=DEPOSIT");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(ADMIN.password);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/dashboard\/transactions\?type=DEPOSIT$/);
  await page.goto("/login");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("the sign-in form explains what is wrong", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText("Saisissez votre email.")).toBeVisible();
  await page.getByLabel("Email").fill("personne@akiba.test");
  const password = page.getByLabel("Mot de passe", { exact: true });
  await password.fill("mauvais-mot-de-passe");
  await page.getByRole("button", { name: "Afficher le mot de passe" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Email ou mot de passe incorrect" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("a password sent before the page is ready never reaches the address", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill("personne@akiba.test");
  await page.getByLabel("Mot de passe", { exact: true }).fill("ne-doit-pas-fuiter");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Email")).toHaveValue("");
});

test("a session left alone warns, then signs itself out", async ({ page }) => {
  const lastSeen = (minutesAgo: number) =>
    page.evaluate((ms) => window.localStorage.setItem("akiba.last-action", String(Date.now() - ms)), minutesAgo * 60_000);
  await login(page, ADMIN);
  await page.goto("/dashboard/clients");
  await expect(page.getByRole("heading", { level: 1, name: "Clients" })).toBeVisible();
  const warning = page.getByRole("dialog", { name: "Vous êtes toujours là ?" });
  await lastSeen(14.5);
  await expect(warning).toBeVisible();
  await warning.getByRole("button", { name: "Rester connecté" }).click();
  await expect(warning).toBeHidden();
  await lastSeen(16);
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fclients&idle=1$/);
  await expect(page.getByText("sans activité. Reconnectez-vous")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("the server only listens to AKIBA's own pages, with its protections on", async ({ request, baseURL }) => {
  const page = await request.get("/login");
  expect(page.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[0-9a-f]{32}' 'strict-dynamic';.*frame-ancestors 'none'/);
  expect(page.headers()["strict-transport-security"]).toContain("max-age=63072000");
  const elsewhere = { headers: { Origin: "https://ailleurs.example" }, data: { email: ADMIN.email, password: "x" } };
  expect((await request.post("/api/session", elsewhere)).status()).toBe(403);
  const oversized = { headers: { Origin: baseURL! }, data: { email: "a".repeat(40_000), password: "x" } };
  expect((await request.post("/api/session", oversized)).status()).toBe(413);
  expect((await request.get("/api/backend/clients")).status()).toBe(401);
  expect((await request.get("/api/backend/auth/login")).status()).toBe(404);
});

test.describe("signed in as ADMIN", () => {
  test.use({ storageState: ADMIN_SESSION });

  test("the client form reports missing fields and a phone already used", async ({ page }) => {
    const existing = await createClient(page, "a");
    await page.goto("/dashboard/clients/new");
    await page.getByRole("button", { name: "Créer le client" }).click();
    await expect(page.getByText("Choisissez le genre.")).toBeVisible();
    await expect(page.getByText("L'adresse est obligatoire.")).toBeVisible();
    await page.getByLabel("Prénom").fill("Doublon");
    await page.getByLabel("Nom", { exact: true }).fill("Téléphone");
    await page.getByLabel("Genre").selectOption("FEMALE");
    await page.getByLabel("Date de naissance").fill("1992-02-02");
    await page.getByLabel("Type de pièce").selectOption("PASSPORT");
    await page.getByLabel("Numéro de pièce").fill(`P${Date.now()}`);
    await page.getByLabel("Téléphone").fill(existing.phone);
    await page.getByLabel("Adresse").fill("Kara");
    await page.getByRole("button", { name: "Créer le client" }).click();
    await expect(page.getByLabel("Téléphone")).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/new$/);
  });

  test("a password too close to the name is refused under its own field", async ({ page }) => {
    await page.goto("/dashboard/agents");
    await page.getByRole("button", { name: "Nouvel agent" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Prénom").fill("Afi");
    await dialog.getByLabel("Nom", { exact: true }).fill("Agbodjanvi");
    await dialog.getByLabel("Email").fill("refus@akiba.test");
    const password = dialog.getByLabel("Mot de passe", { exact: true });
    await password.fill("agbodjanvi1");
    await dialog.getByRole("button", { name: "Créer le compte" }).click();
    await expect(password).toHaveAttribute("aria-invalid", "true");
    await expect(dialog.getByText("trop semblable")).toBeVisible();
  });

  test("a deactivated agent loses access at once", async ({ page, browser }) => {
    const agent = await createAgent(page, "b");
    const other = await (await browser.newContext({ storageState: undefined })).newPage();
    await firstSignIn(other, agent);
    await page.getByRole("link", { name: `${agent.first} ${agent.last}` }).first().click();
    await page.getByRole("button", { name: "Désactiver" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Désactiver le compte" }).click();
    await expect(page.getByRole("button", { name: "Réactiver" })).toBeVisible();
    await other.goto("/dashboard/clients");
    await expect(other).toHaveURL(/\/login/);
    await other.getByLabel("Email").fill(agent.email);
    await other.getByLabel("Mot de passe", { exact: true }).fill(agent.password);
    await other.getByRole("button", { name: "Se connecter" }).click();
    await expect(other.getByRole("alert").first()).toBeVisible();
    await expect(other).toHaveURL(/\/login/);
  });

  test("someone changes their own password and stays signed in", async ({ page, browser }) => {
    const agent = await createAgent(page, "d");
    const own = await (await browser.newContext({ storageState: undefined })).newPage();
    await login(own, agent);
    // Nothing else is served before that choice, whatever the address.
    await own.goto("/dashboard/clients");
    await expect(own.getByRole("heading", { level: 1 })).toHaveText("Choisissez votre mot de passe");
    expect((await own.request.get("/api/backend/clients")).status()).toBe(403);
    await firstSignIn(own, agent, { signedIn: true });

    await own.goto("/dashboard/profile");
    const next = `Encore-${agent.password}`;
    await own.getByLabel("Mot de passe actuel", { exact: true }).fill("ce-n-est-pas-lui");
    await own.getByLabel("Nouveau mot de passe", { exact: true }).fill(next);
    await own.getByLabel("Le même, une seconde fois", { exact: true }).fill(`${next}x`);
    await own.getByRole("button", { name: "Changer le mot de passe" }).click();
    await expect(own.getByText("Les deux mots de passe sont différents.")).toBeVisible();
    await own.getByLabel("Le même, une seconde fois", { exact: true }).fill(next);
    await own.getByRole("button", { name: "Changer le mot de passe" }).click();
    await expect(own.getByText("Ce n'est pas votre mot de passe actuel.")).toBeVisible();
    await own.getByLabel("Mot de passe actuel", { exact: true }).fill(agent.password);
    await own.getByRole("button", { name: "Changer le mot de passe" }).click();
    await expect(own.getByText("Vos autres sessions sont fermées.")).toBeVisible();
    await own.goto("/dashboard/clients");
    await expect(own.getByRole("heading", { level: 1, name: "Clients" })).toBeVisible();
  });

  test("loading, failure and retry are visible", async ({ page }) => {
    let failing = true;
    await page.route("**/api/backend/clients?*", async (route) => {
      if (!failing) return route.continue();
      await new Promise((r) => setTimeout(r, 400));
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ detail: "Le service est indisponible." }) });
    });
    await page.goto("/dashboard/clients");
    await expect(page.getByRole("status").first()).toBeAttached();
    const retry = page.getByRole("button", { name: "Réessayer" });
    await expect(retry).toBeVisible({ timeout: 20_000 });
    failing = false;
    await retry.click();
    await expect(retry).toBeHidden();
  });

  test("a deposit confirmed again after a network cut is recorded once", async ({ page }) => {
    const client = await createClient(page, "c");
    await page.goto(`/dashboard/transactions/new?type=DEPOSIT&client=${client.id}`);
    await page.getByLabel("Montant du dépôt").fill("5000");
    await page.keyboard.press("Enter");
    const confirm = page.getByRole("button", { name: /Confirmer le dépôt/ });
    await expect(confirm).toBeVisible();
    await page.waitForTimeout(600);
    // Django records the first request, but its answer never reaches the browser.
    let cut = true;
    await page.route("**/api/backend/transactions/deposit*", async (route) => {
      if (!cut) return route.continue();
      cut = false;
      await route.fetch();
      await route.abort("connectionreset");
    });
    await confirm.click();
    await expect(page.getByText("il ne sera pas compté deux fois")).toBeVisible();
    await confirm.click();
    await expect(page.getByRole("heading", { name: "Dépôt enregistré" })).toBeVisible();
    await page.getByRole("button", { name: "Voir la fiche client" }).click();
    await expect(page.getByRole("region", { name: "Wallet" })).toContainText(/5\s000/);
    await expect(page.getByRole("table", { name: "Opérations" }).getByRole("row")).toHaveCount(2);
  });

  for (const [label, width] of [["phone", 375], ["tablet", 768], ["small laptop", 1024], ["desktop", 1440]] as const) {
    test(`every screen fits a ${label} (${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 860 });
        for (const path of ["/dashboard", "/dashboard/clients", "/dashboard/clients/new", "/dashboard/transactions", "/dashboard/transactions/new", "/dashboard/express", "/dashboard/documents", "/dashboard/agents", "/dashboard/profile"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(extra, `${path} overflows`).toBeLessThanOrEqual(0);
        await page.waitForLoadState("networkidle");
        const clipped = await page.locator("main table").evaluateAll((tables) => tables.filter((t) => t.scrollWidth > t.parentElement!.clientWidth + 1).length);
        expect(clipped, `${path} has a clipped table`).toBe(0);
      }
      const nav = page.getByRole("navigation", { name: /^Navigation/ }).first();
      await expect(nav).toBeVisible();
    });
  }
});
