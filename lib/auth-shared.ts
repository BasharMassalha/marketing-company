import { SignJWT, jwtVerify } from "jose";

import type { Role, SessionUser } from "@/lib/types";

export const SESSION_COOKIE = "mc_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function getSecretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set to at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    role: user.role,
    username: user.username,
    brandSlug: user.brandSlug,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function readSessionToken(
  token: string | undefined | null,
): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const role = payload.role as Role | undefined;
    const username = payload.username as string | undefined;
    if (!role || !username) return null;
    return {
      role,
      username,
      brandSlug: (payload.brandSlug as string | null | undefined) ?? null,
    };
  } catch {
    return null;
  }
}

export function homePathForUser(user: SessionUser): string {
  if (user.role === "admin") return "/admin";
  if (user.role === "brand" && user.brandSlug) {
    return `/brand/${user.brandSlug}`;
  }
  return "/login";
}
