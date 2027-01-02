// Eigen betaalbewijs bekijken, alleen voor de ingelogde klant van die bestelling. Core controleert van wie het is.
import { getProofFile } from "@/lib/server/account";

export async function GET(_: Request, { params }: RouteContext<"/api/account/bewijs/[id]">) {
  const { id } = await params;
  const file = /^[1-9]\d{0,11}$/.test(id) ? await getProofFile(Number(id)).catch(() => null) : null;
  if (!file) return new Response("Niet gevonden", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mime,
      "Content-Disposition": `inline; filename="betaalbewijs.${file.mime === "application/pdf" ? "pdf" : "jpg"}"`,
      // Niet bij een pdf: die opent in Chrome dan niet.
      ...(file.mime === "application/pdf" ? {} : { "Content-Security-Policy": "default-src 'none'; sandbox" }),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
