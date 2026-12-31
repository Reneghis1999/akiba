import { test as setup } from "@playwright/test";

import { ADMIN, ADMIN_SESSION, login } from "./helpers";

setup("sign in as ADMIN", async ({ page }) => {
  setup.skip(!ADMIN.password, "AKIBA_ADMIN_EMAIL and AKIBA_ADMIN_PASSWORD are required");
  await login(page, ADMIN);
  await page.context().storageState({ path: ADMIN_SESSION });
});
