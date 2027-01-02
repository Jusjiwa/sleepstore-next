// Factuur als PDF voor de ingelogde klant, rechtstreeks uit WP Overnight via SleepStore Core.
import { getInvoice } from "@/lib/server/account";

export async function GET(_: Request, { params }: RouteContext<"/api/account/factuur/[id]">) {
  const { id } = await params;
  if (!/^[1-9]\d{0,11}$/.test(id)) return new Response("Niet gevonden", { status: 404 });
  const inv = await getInvoice(Number(id)).catch(() => null);
  if (!inv) return new Response("Niet gevonden", { status: 404 });
  const name = inv.filename.replace(/[^\w.-]/g, "_") || `factuur-${id}.pdf`;
  return new Response(Buffer.from(inv.pdf, "base64"), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" },
  });
}
