import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/session";

export async function POST(request: Request) {
  let username = "";
  let password = "";
  try {
    const payload = await request.json();
    if (typeof payload.username === "string" && payload.username.length <= 64) username = payload.username;
    if (typeof payload.password === "string" && payload.password.length <= 256) password = payload.password;
  } catch {
    return NextResponse.json({ error: "Enter your username and password." }, { status: 400 });
  }

  try {
    // Vercel overwrites this header. Other hosts share a conservative bucket.
    const requester = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : null;
    const { data, error } = await getSupabaseAdmin().rpc("authenticate_account", {
      p_requester: requester || "local", p_username: username, p_password: password,
    });
    if (error) throw error;
    if (data?.limited) return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });
    if (!Number.isInteger(data?.version)) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      return NextResponse.json({ error: "Username or password is incorrect." }, { status: 401 });
    }

    const token = createSessionToken(username, data.version);
    if (request.headers.get("x-hirono-client") === "android") {
      return NextResponse.json({ username, token }, { headers: { "Cache-Control": "no-store" } });
    }
    const response = NextResponse.json({ ok: true, username });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
    return response;
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "The archive is not configured yet." }, { status: 503 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
