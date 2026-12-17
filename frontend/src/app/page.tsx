import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/** Internal application: no public page. Straight to the workspace or the sign-in screen. */
export default async function Root() {
  const jar = await cookies();
  redirect(jar.has("akiba_refresh") ? "/dashboard" : "/login");
}
