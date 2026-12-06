import { getCatalog } from "@/lib/catalog";

export async function GET() {
  try {
    return Response.json({ releases: await getCatalog() }, {
      headers: { "Cache-Control": "public, max-age=0, must-revalidate" },
    });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not load the catalog." }, { status: 503 });
  }
}
