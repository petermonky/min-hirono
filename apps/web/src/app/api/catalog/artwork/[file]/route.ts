import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^[a-f0-9]{64}\.(png|jpe?g|webp)$/.test(file)) return new Response(null, { status: 404 });
  const { data, error } = await getSupabaseAdmin().storage.from("catalog").download("artwork/" + file);
  if (error) {
    return new Response(null, { status: /not found/i.test(error.message) ? 404 : 503 });
  }
  return new Response(data, { headers: {
    "Content-Type": data.type,
    "Cache-Control": "public, max-age=31536000, immutable",
  } });
}
