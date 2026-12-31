import { NextResponse, type NextRequest } from "next/server";

/**
 * Route protection. A session exists while the httpOnly refresh cookie
 * is present; the BFF clears it as soon as Django rejects the token.
 * Role checks happen in the dashboard layout (role comes from /auth/me/).
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has("akiba_refresh");
  const { pathname, search } = request.nextUrl;

  // No public page: the root only sends staff to the right place.
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = hasSession ? "/dashboard" : "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (pathname.startsWith("/dashboard") && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  if (pathname === "/login" && hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/login"],
};
