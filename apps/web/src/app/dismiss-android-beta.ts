"use server";

import { androidBetaEligible } from "@/lib/android-beta";
import { getSession } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function dismissAndroidBeta() {
  const session = await getSession();
  if (!session || !androidBetaEligible(session.username, process.env.VERCEL_ENV)) return false;
  const { error } = await getSupabaseAdmin().from("accounts")
    .update({ android_beta_dismissed: true }).eq("username", session.username);
  return !error;
}
