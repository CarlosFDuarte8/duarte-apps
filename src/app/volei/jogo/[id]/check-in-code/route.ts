import { z } from "zod";
import QRCode from "qrcode";
import { currentPlayer } from "@/lib/volei/player-session";
import { serviceClient } from "@/lib/escalas/supabase";

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
};

/** Generated only when the member opens the QR; never cached across identities. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404, headers: privateHeaders });
  const player = await currentPlayer();
  if (
    !player ||
    !player.is_active ||
    player.blocked ||
    player.membership_status !== "approved"
  ) {
    return new Response(null, { status: 401, headers: privateHeaders });
  }
  const client = serviceClient();
  const [event, attendance] = await Promise.all([
    client
      .from("volei_events")
      .select("id,presence_closed_at")
      .eq("id", id)
      .maybeSingle(),
    client
      .from("volei_attendance")
      .select("status")
      .eq("event_id", id)
      .eq("member_id", player.id)
      .maybeSingle(),
  ]);
  if (event.error || attendance.error)
    return new Response(null, { status: 503, headers: privateHeaders });
  if (
    !event.data ||
    event.data.presence_closed_at ||
    attendance.data?.status !== "confirmado"
  ) {
    return new Response(null, { status: 404, headers: privateHeaders });
  }
  const url = new URL(request.url);
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    url.host;
  if (host.length > 255 || !/^[a-z0-9.\-:\[\]]+$/i.test(host))
    return new Response(null, { status: 400, headers: privateHeaders });
  const protocol =
    request.headers.get("x-forwarded-proto") === "https" ||
    url.protocol === "https:"
      ? "https"
      : "http";
  const target = `/admin/volei/${id}/check-in/${player.id}`;
  const image = await QRCode.toBuffer(
    `${protocol}://${host}/volei/entrar?next=${encodeURIComponent(target)}`,
    {
      width: 448,
      margin: 4,
      errorCorrectionLevel: "M",
    },
  );
  return new Response(new Uint8Array(image), {
    headers: { ...privateHeaders, "Content-Type": "image/png" },
  });
}
