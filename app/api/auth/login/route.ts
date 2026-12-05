import { NextResponse } from "next/server";

import {
  createSessionToken,
  homePathForUser,
  sessionCookieOptions,
  verifyCredentials,
} from "@/lib/auth";

export async function POST(request: Request) {
  let body: { username?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const username = body.username?.trim() ?? "";
  const password = body.password ?? "";
  if (!username || !password) {
    return NextResponse.json(
      { error: "Username and password required" },
      { status: 400 },
    );
  }

  const user = verifyCredentials(username, password);
  if (!user) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const token = await createSessionToken(user);
  const response = NextResponse.json({
    ok: true,
    user: {
      role: user.role,
      username: user.username,
      brandSlug: user.brandSlug,
    },
    redirectTo: homePathForUser(user),
  });
  response.cookies.set(sessionCookieOptions(token));
  return response;
}
