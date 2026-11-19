import { publicNotices } from "@/lib/volei/notice-repository";

export const dynamic = "force-dynamic";
export async function GET() {
  try { return Response.json(await publicNotices(),{ headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ error: "Não foi possível carregar os avisos." },{ status: 503 }); }
}
