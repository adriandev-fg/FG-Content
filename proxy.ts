import { NextResponse, type NextRequest } from "next/server";
import { skipLogin } from "@/lib/dev-login";
import { redirectKeepingCookies, refreshSession } from "@/lib/supabase/proxy";

const LOGIN = "/login";

/**
 * Every page needs a signed-in user, except the login page. This is the fast first check; lib/auth.ts
 * checks the user's Bravio panel profile (admin or client, and which business) on every page and action.
 */
export async function proxy(request: NextRequest) {
  if (skipLogin()) return request.nextUrl.pathname === LOGIN ? NextResponse.redirect(new URL("/ai", request.url)) : NextResponse.next();
  const { response, signedIn } = await refreshSession(request);
  const { pathname, search } = request.nextUrl;
  if (!signedIn && pathname !== LOGIN) {
    const to = new URL(LOGIN, request.url);
    if (pathname !== "/") to.searchParams.set("next", pathname + search);
    return redirectKeepingCookies(response, to);
  }
  return response;
}

export const config = {
  matcher: ["/((?!api|_next|favicon\\.ico|.*\\.svg).*)"],
};
