import { NextResponse, type NextRequest } from "next/server";

import {
  SESSION_COOKIE,
  homePathForUser,
  readSessionToken,
} from "@/lib/auth-shared";

const PUBLIC_PATHS = new Set(["/login"]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await readSessionToken(token);
  const isPublic = PUBLIC_PATHS.has(pathname);

  if (!session && !isPublic && pathname !== "/") {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (!session && pathname === "/") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (session && (pathname === "/login" || pathname === "/")) {
    return NextResponse.redirect(new URL(homePathForUser(session), request.url));
  }

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (!session || session.role !== "admin") {
      if (pathname.startsWith("/api/admin")) {
        return NextResponse.json(
          { error: session ? "Forbidden" : "Unauthorized" },
          { status: session ? 403 : 401 },
        );
      }
      if (!session) {
        return NextResponse.redirect(new URL("/login", request.url));
      }
      return NextResponse.redirect(new URL(homePathForUser(session), request.url));
    }
  }

  const brandPageMatch = pathname.match(/^\/brand\/([^/]+)/);
  const brandApiMatch = pathname.match(/^\/api\/brand\/([^/]+)/);
  const brandSlug = brandPageMatch?.[1] ?? brandApiMatch?.[1];

  if (brandSlug) {
    if (!session) {
      if (brandApiMatch) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.role === "brand" && session.brandSlug !== brandSlug) {
      if (brandApiMatch) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.redirect(
        new URL(homePathForUser(session), request.url),
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
