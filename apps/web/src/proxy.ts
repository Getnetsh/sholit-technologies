import { NextResponse, type NextRequest } from "next/server";

const ACCOUNT_PAGE = "/admin/account";

/**
 * Admin requests: send sessions that still use a temporary password to My account (the API refuses
 * them everything else anyway), and pass the requested path to server layouts.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedIn = Boolean(request.cookies.get("sholit_admin_session")?.value);
  const mustChange = request.cookies.get("sholit_password_change")?.value === "1";
  if (signedIn && mustChange && pathname !== ACCOUNT_PAGE && request.method === "GET") {
    const target = new URL(ACCOUNT_PAGE, request.url);
    target.searchParams.set("first", "1");
    return NextResponse.redirect(target);
  }
  const headers = new Headers(request.headers);
  headers.set("x-sholit-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
