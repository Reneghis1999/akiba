import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/** AKIBA has no public page. `proxy.ts` already routes `/`; this is the fallback. */
export default async function RootPage() {
  redirect((await cookies()).has("akiba_refresh") ? "/dashboard" : "/login");
}
