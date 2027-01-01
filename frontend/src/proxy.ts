import { NextResponse, type NextRequest } from "next/server";

import { contentSecurityPolicy } from "@/lib/server/csp";

/**
 * Route protection and Content Security Policy.
 *
 * A session exists while the httpOnly refresh cookie is present; the BFF clears it as soon
 * as Django rejects the token. Role checks happen in the dashboard layout (role comes from
 * /auth/me/), and every right is checked again by Django.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has("akiba_refresh");
  const { pathname, search } = request.nextUrl;

  // 303: a form sent to a page that moves must not be sent again to the next one.
  const redirectTo = (path: string, next?: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    if (next) url.searchParams.set("next", next);
    return NextResponse.redirect(url, request.method === "POST" ? 303 : 307);
  };

  // No public page: the root only sends staff to the right place.
  if (pathname === "/") return redirectTo(hasSession ? "/dashboard" : "/login");
  if (pathname.startsWith("/dashboard") && !hasSession) return redirectTo("/login", `${pathname}${search}`);
  if (pathname === "/login") {
    if (hasSession) return redirectTo("/dashboard");
    // The form was sent before the page was ready: show it again, nothing was read.
    if (request.method === "POST") return redirectTo("/login");
  }

  // Next.js reads the nonce from this request header and puts it on its own scripts.
  const policy = contentSecurityPolicy(crypto.randomUUID().replaceAll("-", ""));
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // Every page. The API and the static files have their own headers in next.config.ts.
  matcher: ["/((?!api/|_next/static/|_next/image|icon\\.svg).*)"],
};
