import "server-only";
import { cache } from "react";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const SESSION_COOKIE = "hirono_archive_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export type AccountSession = {
  username: string;
  version: number;
};

function sessionSecret() {
  const value = process.env.HIRONO_SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error("HIRONO_SESSION_SECRET must be at least 32 characters long.");
  }
  return value;
}

function signature(encodedUsername: string, expiresAt: string, version?: string) {
  return createHmac("sha256", sessionSecret())
    .update(`hirono-archive:${encodedUsername}:${expiresAt}${version === undefined ? "" : ":" + version}`)
    .digest("base64url");
}

export function createSessionToken(username: string, version: number) {
  const encodedUsername = Buffer.from(username).toString("base64url");
  const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_MAX_AGE);
  return `${encodedUsername}.${expiresAt}.${version}.${signature(encodedUsername, expiresAt, String(version))}`;
}

export function verifySessionToken(token?: string): AccountSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3 && parts.length !== 4) return null;
  const [encodedUsername, expiresAt] = parts;
  // Existing three-part tokens belong to version zero until the password changes.
  const version = parts.length === 4 ? parts[2] : undefined;
  if (version !== undefined && !/^\d{1,10}$/.test(version)) return null;
  const providedSignature = parts[parts.length - 1];

  const expiry = Number(expiresAt);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(expiry) || expiry <= now || expiry > now + SESSION_MAX_AGE + 60) return null;

  try {
    const expected = Buffer.from(signature(encodedUsername, expiresAt, version));
    const provided = Buffer.from(providedSignature);
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;

    const username = Buffer.from(encodedUsername, "base64url").toString("utf8");
    if (!username || username.length > 64) return null;
    return { username, version: Number(version ?? 0) };
  } catch {
    return null;
  }
}

export const getSession = cache(async function getSession() {
  const cookieStore = await cookies();
  const authorization = (await headers()).get("authorization");
  const token = authorization ? /^Bearer (\S+)$/i.exec(authorization)?.[1] : cookieStore.get(SESSION_COOKIE)?.value;
  const session = verifySessionToken(token);
  if (!session) return null;

  const { data, error } = await getSupabaseAdmin()
    .from("accounts")
    .select("username, avatar_path, session_version, android_beta_dismissed")
    .eq("username", session.username)
    .maybeSingle();
  if (error) throw new Error(`Unable to validate the account: ${error.message}`);
  return data?.session_version === session.version ? { ...session, androidBetaDismissed: data.android_beta_dismissed === true, avatarPath: data.avatar_path as string | null } : null;
});

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
  priority: "high" as const,
};
