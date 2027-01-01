import { expect, test as base, type Page } from "@playwright/test";

/** Every test also checks that the Content Security Policy had nothing to refuse. */
export const test = base.extend<{ policy: void }>({
  policy: [
    async ({ context }, use) => {
      const refused: string[] = [];
      context.on("console", (m) => {
        if (/content security policy/i.test(m.text())) refused.push(m.text());
      });
      await use();
      expect(refused).toEqual([]);
    },
    { auto: true },
  ],
});

export const ADMIN = {
  email: process.env.AKIBA_ADMIN_EMAIL ?? "",
  password: process.env.AKIBA_ADMIN_PASSWORD ?? "",
};

/** Ignored by Git, like everything in test-results. */
export const ADMIN_SESSION = "test-results/admin-session.json";

/** Unique per call: accounts, clients and transactions are never deleted. */
const unique = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const digits = (n: number) =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");

/** Regular expression for an amount, whatever kind of space separates the thousands. */
export const amount = (n: number) => new RegExp(`(?<![\\d\\s])${n.toLocaleString("en-US").replace(/,/g, "\\s")}(?!\\s?\\d)`);

export async function login(page: Page, who: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

/** Signs in with the password handed over, then chooses a personal one: `agent.password` becomes that one. */
export async function firstSignIn(page: Page, agent: { email: string; password: string }, { signedIn = false } = {}) {
  if (!signedIn) await login(page, agent);
  await expect(page.getByRole("heading", { name: "Choisissez votre mot de passe" })).toBeVisible();
  const own = `Personnel-${agent.password}`;
  await page.getByLabel("Nouveau mot de passe", { exact: true }).fill(own);
  await page.getByLabel("Le même, une seconde fois", { exact: true }).fill(own);
  await page.getByRole("button", { name: "Enregistrer et entrer" }).click();
  await expect(page.getByRole("heading", { name: "Choisissez votre mot de passe" })).toBeHidden();
  agent.password = own;
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/login/);
}

/** Creates an AGENT through the interface; the page must be signed in as ADMIN. */
export async function createAgent(page: Page, suffix = "") {
  const run = unique();
  const agent = { first: "Afi", last: `Testdunnomtreslong${run}${suffix}`, email: `agent.${run}${suffix}@akiba.test`, password: `Marche-${digits(8)}-Kpalime` };
  await page.goto("/dashboard/agents");
  await page.getByRole("button", { name: "Nouvel agent" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Prénom").fill(agent.first);
  await dialog.getByLabel("Nom", { exact: true }).fill(agent.last);
  await dialog.getByLabel("Email").fill(agent.email);
  await dialog.getByLabel("Mot de passe", { exact: true }).fill(agent.password);
  await dialog.getByRole("button", { name: "Créer le compte" }).click();
  // What the administrator hands over, then closes.
  await expect(dialog).toContainText(agent.email);
  await expect(dialog).toContainText(agent.password);
  await dialog.getByRole("button", { name: "Terminé" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: `${agent.first} ${agent.last}` }).first()).toBeVisible();
  return agent;
}

export async function createClient(page: Page, suffix = "") {
  const run = unique();
  const client = { first: "Kokou", last: `Essaidunnomtreslong${run}${suffix}`, phone: `+2289${digits(7)}` };
  await page.goto("/dashboard/clients/new");
  await page.getByLabel("Prénom").fill(client.first);
  await page.getByLabel("Nom", { exact: true }).fill(client.last);
  await page.getByLabel("Genre").selectOption("MALE");
  await page.getByLabel("Date de naissance").fill("1990-05-12");
  await page.getByLabel("Type de pièce").selectOption("NATIONAL_ID");
  await page.getByLabel("Numéro de pièce").fill(`TG-${run}${suffix}-${digits(4)}`);
  await page.getByLabel("Téléphone").fill(client.phone);
  await page.getByLabel("Adresse").fill("Lomé, Bè");
  await page.getByRole("button", { name: "Créer le client" }).click();
  await expect(page).toHaveURL(/\/dashboard\/clients\/[0-9a-f-]{36}$/);
  return { ...client, name: `${client.first} ${client.last}`, id: page.url().split("/").pop()! };
}
