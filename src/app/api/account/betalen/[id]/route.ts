// "Nu betalen" in Mijn account. De ordersleutel staat niet in de lijst met bestellingen: deze route haalt hem op voor de ingelogde
// klant en stuurt door naar het betaalscherm. Gebruik een gewone <a>, geen <Link>: die zou hem vooraf al ophalen.
import { payPath } from "@/lib/server/account";

export async function GET(_: Request, { params }: RouteContext<"/api/account/betalen/[id]">) {
  const { id } = await params;
  const path = /^[1-9]\d{0,11}$/.test(id) ? await payPath(Number(id)).catch(() => null) : null;
  return new Response(null, { status: 303, headers: { Location: path ?? "/account", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
