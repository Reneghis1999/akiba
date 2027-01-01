import { readFile } from "node:fs/promises";

import { expect } from "@playwright/test";

import { ADMIN, amount, createAgent, createClient, firstSignIn, login, logout, test } from "./helpers";

test("the whole counter day, from the administrator to the refused withdrawal", async ({ page, browser }) => {
  test.skip(!ADMIN.password, "AKIBA_ADMIN_EMAIL and AKIBA_ADMIN_PASSWORD are required");
  let agent!: Awaited<ReturnType<typeof createAgent>>;
  let client!: Awaited<ReturnType<typeof createClient>>;
  /** Registered by the administrator: outside the agent's portfolio. */
  let outsider!: Awaited<ReturnType<typeof createClient>>;
  const wallet = page.getByRole("region", { name: "Wallet" });

  await test.step("ADMIN signs in and sees the overview", async () => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await login(page, ADMIN);
    await expect(page.getByRole("heading", { level: 1, name: /^Bonjour/ })).toBeVisible();
    await expect(page.getByRole("region", { name: "Position du jour" })).toContainText("Solde total");
  });

  await test.step("ADMIN registers a client and creates an agent, then signs out", async () => {
    outsider = await createClient(page, "ailleurs");
    agent = await createAgent(page);
    await logout(page);
  });

  await test.step("AGENT signs in, chooses a password, and starts from an empty portfolio", async () => {
    await firstSignIn(page, agent);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Bonjour ${agent.first}`);
    await expect(page.getByText("Aucune opération enregistrée")).toBeVisible();
  });

  await test.step("AGENT creates a client; the wallet opens by itself at 0 FCFA", async () => {
    client = await createClient(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(client.name);
    await expect(wallet).toContainText(/Solde du wallet\s*0\s*FCFA/);
  });

  await test.step("deposit of 100 000 FCFA", async () => {
    await wallet.getByRole("link", { name: "Dépôt" }).click();
    await page.getByLabel("Montant du dépôt").fill("100000");
    await page.getByRole("button", { name: "Vérifier avant de confirmer" }).click();
    await expect(page.getByText("Solde après")).toBeVisible();
    await page.waitForTimeout(600); // the confirm button ignores reflex clicks for half a second
    await page.getByRole("button", { name: /Confirmer le dépôt de/ }).click();
    await expect(page.getByRole("heading", { name: "Dépôt enregistré" })).toBeVisible();
  });

  await test.step("the receipt can be read and downloaded", async () => {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Télécharger le reçu" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/AKB-[A-Z0-9]+\.pdf$/);
    expect((await readFile(await file.path())).subarray(0, 5).toString()).toBe("%PDF-");
    await page.getByRole("link", { name: "Voir et imprimer le reçu" }).click();
    const sheet = page.getByRole("article", { name: /^Reçu AKB-/ });
    await expect(sheet).toContainText(client.name);
    await expect(sheet).toContainText(amount(100_000));
    await expect(sheet).toContainText(`${agent.first} ${agent.last}`);
  });

  await test.step("the balance is 100 000 FCFA", async () => {
    await page.goto(`/dashboard/clients/${client.id}`);
    await expect(wallet).toContainText(amount(100_000));
  });

  await test.step("withdrawal of 25 000 FCFA leaves 75 000 FCFA", async () => {
    await wallet.getByRole("link", { name: "Retrait" }).click();
    await page.getByLabel("Montant du retrait").fill("25000");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: /Confirmer le retrait de/ })).toBeVisible();
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: /Confirmer le retrait de/ }).click();
    await expect(page.getByRole("heading", { name: "Retrait enregistré" })).toBeVisible();
    await page.getByRole("button", { name: "Voir la fiche client" }).click();
    await expect(wallet).toContainText(amount(75_000));
  });

  await test.step("the history lists both operations", async () => {
    const rows = page.getByRole("table", { name: "Opérations" }).getByRole("row");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(1)).toContainText("Retrait");
    await expect(rows.nth(2)).toContainText("Dépôt");
  });

  await test.step("the statement balances and exports to PDF and CSV", async () => {
    await page.getByRole("link", { name: "Relevé" }).click();
    const sheet = page.getByRole("article", { name: "Relevé de compte" });
    await expect(sheet).toContainText(client.name);
    await expect(sheet).toContainText(/Solde de clôture\s*=?\s*75\s000/);
    await expect(sheet).toContainText("2 opérations sur la période");
    const pdf = page.waitForEvent("download");
    await page.getByRole("button", { name: "Télécharger le PDF" }).click();
    expect((await readFile(await (await pdf).path())).subarray(0, 5).toString()).toBe("%PDF-");
    const csv = page.waitForEvent("download");
    await page.getByRole("button", { name: "CSV" }).click();
    const text = (await readFile(await (await csv).path())).toString("utf8");
    expect(text).toContain("75000");
    expect(text).toContain("AKB-");
  });

  await test.step("Express finds the client and refuses a withdrawal above the balance", async () => {
    await page.goto("/dashboard");
    // The page listens to the keyboard once React has taken over, which the figures prove.
    await expect(page.getByRole("region", { name: "Position du jour" })).toContainText(amount(75_000));
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Nom ou téléphone du client" }).fill(client.phone.slice(4));
    await page.getByRole("option", { name: new RegExp(client.name) }).click();
    await expect(page).toHaveURL(/\/dashboard\/express\?client=/);
    await expect(page.getByRole("heading", { level: 2, name: client.name })).toBeVisible();
    await page.keyboard.press("r");
    await page.getByLabel("Montant du retrait").fill("75001");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: "Solde insuffisant" })).toContainText(/75\s000\sFCFA disponibles/);
    await expect(page.getByRole("button", { name: /Confirmer/ })).toHaveCount(0);
  });

  await test.step("the refused withdrawal changed nothing, even when sent straight to the API", async () => {
    const response = await page.evaluate(async (id) => {
      const res = await fetch("/api/backend/transactions/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ client_id: id, amount: "75001.00" }),
      });
      return { status: res.status, body: await res.text() };
    }, client.id);
    expect(response.status, response.body).toBe(400);
    await page.goto(`/dashboard/clients/${client.id}`);
    await expect(wallet).toContainText(amount(75_000));
  });

  await test.step("statistics follow", async () => {
    await page.goto("/dashboard");
    const day = page.getByRole("region", { name: "Position du jour" });
    await expect(day).toContainText(amount(100_000));
    await expect(day).toContainText(amount(25_000));
    await expect(day).toContainText(amount(75_000));
  });

  await test.step("transfer of 20 000 FCFA to the client of someone else, found by phone number only", async () => {
    await page.goto(`/dashboard/clients/${client.id}`);
    await wallet.getByRole("link", { name: "Transfert" }).click();
    const search = page.getByRole("combobox", { name: "Bénéficiaire" });
    await search.fill(outsider.last);
    await expect(page.getByText("tapez son numéro de téléphone complet")).toBeVisible();
    await search.fill(outsider.phone);
    await expect(page.getByRole("option", { name: new RegExp(outsider.name) })).toBeVisible();
    await expect(page.getByRole("option")).not.toContainText("FCFA");
    await search.press("Enter");
    await page.getByLabel("Montant du transfert").fill("20000");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: `Transfert à ${outsider.name}` })).toBeVisible();
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: /Confirmer le transfert de/ }).click();
    await expect(page.getByRole("heading", { name: "Transfert enregistré" })).toBeVisible();
    await page.getByRole("link", { name: "Voir et imprimer le reçu" }).click();
    const sheet = page.getByRole("article", { name: /^Reçu AKB-/ });
    await expect(sheet).toContainText("Reçu de transfert");
    await expect(sheet).toContainText(outsider.name);
    await expect(sheet).toContainText(amount(55_000));
  });

  await test.step("the transfer is in the history and the day still adds up", async () => {
    await page.goto(`/dashboard/clients/${client.id}`);
    await expect(wallet).toContainText(amount(55_000));
    await expect(page.getByRole("table", { name: "Opérations" }).getByRole("row").nth(1)).toContainText(`Transfert à ${outsider.name}`);
    await page.goto("/dashboard");
    const day = page.getByRole("region", { name: "Position du jour" });
    await expect(day).toContainText(/Transferts\s*−\s*20\s000/);
    await expect(day).toContainText(amount(55_000));
    // The agent can send money to this client, and still has no access to the file.
    await page.goto(`/dashboard/clients/${outsider.id}`);
    await expect(page.getByText("Ressource introuvable.")).toBeVisible();
  });

  await test.step("AGENT has no access to accounts", async () => {
    await expect(page.getByRole("link", { name: "Agents" })).toHaveCount(0);
    await page.goto("/dashboard/agents");
    await expect(page.getByRole("button", { name: "Nouvel agent" })).toHaveCount(0);
    expect(await page.evaluate(() => fetch("/api/backend/users").then((r) => r.status))).toBe(403);
  });

  await test.step("AGENT signs out and can no longer go back in", async () => {
    await logout(page);
    await page.goto("/dashboard/clients");
    await expect(page).toHaveURL(/\/login/);
  });

  await test.step("ADMIN gives the agent a new password: the session left open elsewhere stops at once", async () => {
    const elsewhere = await browser.newContext();
    const other = await elsewhere.newPage();
    await login(other, agent);

    await login(page, ADMIN);
    await page.goto(`/dashboard/clients/${outsider.id}`);
    await expect(wallet).toContainText(amount(20_000));
    await expect(page.getByRole("table", { name: "Opérations" }).getByRole("row").nth(1)).toContainText(`Transfert de ${client.name}`);
    await page.goto(`/dashboard/agents?q=${encodeURIComponent(agent.email)}`);
    await page.getByRole("link", { name: `${agent.first} ${agent.last}` }).first().click();
    await page.getByRole("button", { name: "Nouveau mot de passe" }).click();
    const dialog = page.getByRole("dialog");
    const renewed = `Nouveau-${agent.password}`;
    await dialog.getByLabel("Nouveau mot de passe").fill(renewed);
    await dialog.getByRole("button", { name: "Remplacer le mot de passe" }).click();
    await expect(dialog).toContainText(renewed);
    await dialog.getByRole("button", { name: "Terminé" }).click();
    await logout(page);

    await other.goto("/dashboard/clients");
    await expect(other).toHaveURL(/\/login/);
    await elsewhere.close();

    await page.getByLabel("Email").fill(agent.email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(agent.password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Email ou mot de passe incorrect" })).toBeVisible();

    await firstSignIn(page, { email: agent.email, password: renewed });
    await page.goto(`/dashboard/clients/${client.id}`);
    await expect(wallet).toContainText(amount(55_000));
  });
});
