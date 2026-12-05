import { cookies } from "next/headers";

import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createSessionToken,
  homePathForUser,
  readSessionToken,
} from "@/lib/auth-shared";
import type { SessionUser } from "@/lib/types";

export {
  SESSION_COOKIE,
  createSessionToken,
  homePathForUser,
  readSessionToken,
} from "@/lib/auth-shared";

type CredentialUser = SessionUser & { password: string };

function parseBrandUsers(): CredentialUser[] {
  const raw = process.env.BRAND_USERS ?? "";
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [slug, password] = part.split(":");
      if (!slug || !password) {
        throw new Error(`Invalid BRAND_USERS entry: ${part}`);
      }
      return {
        role: "brand" as const,
        username: slug.trim(),
        brandSlug: slug.trim(),
        password: password.trim(),
      };
    });
}

function getUsers(): CredentialUser[] {
  const adminUser = process.env.ADMIN_USERNAME ?? "admin";
  const adminPass = process.env.ADMIN_PASSWORD;
  if (!adminPass) throw new Error("ADMIN_PASSWORD is not set");

  return [
    {
      role: "admin",
      username: adminUser,
      brandSlug: null,
      password: adminPass,
    },
    ...parseBrandUsers(),
  ];
}

export function verifyCredentials(
  username: string,
  password: string,
): SessionUser | null {
  const user = getUsers().find(
    (u) => u.username === username && u.password === password,
  );
  if (!user) return null;
  return {
    role: user.role,
    username: user.username,
    brandSlug: user.brandSlug,
  };
}

export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  return readSessionToken(jar.get(SESSION_COOKIE)?.value);
}

export function sessionCookieOptions(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function clearSessionCookieOptions() {
  return {
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}
