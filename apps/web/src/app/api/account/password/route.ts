import { NextResponse } from "next/server";
import { getSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Archive locked." }, { status: 401 });

  try {
    const payload = await request.json();
    const password = typeof payload.password === "string" ? payload.password : "";
    const confirmation = typeof payload.confirmPassword === "string" ? payload.confirmPassword : "";

    if (typeof payload.currentPassword !== "string" || !payload.currentPassword || payload.currentPassword.length > 256) return NextResponse.json({ error: "Enter your current password." }, { status: 400 });
    if (Buffer.byteLength(password) > 72) return NextResponse.json({ error: "New password must fit within 72 UTF-8 bytes." }, { status: 400 });
    if (password.length < 6 || password.length > 256) {
      return NextResponse.json({ error: "Password must be between 6 and 256 characters." }, { status: 400 });
    }
    if (password !== confirmation) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin().rpc("change_account_password", {
      p_username: session.username, p_version: session.version, p_current: payload.currentPassword, p_password: password,
    });
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Current password is incorrect or your session has expired." }, { status: 403 });
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
    return response;
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not change your password." }, { status: 503 });
  }
}
