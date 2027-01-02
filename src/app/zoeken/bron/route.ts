// Alles wat het zoekveld tijdens het typen nodig heeft. Wordt pas opgehaald als iemand gaat zoeken.
import { zoekbron } from "@/lib/view/zoekbron";

export async function GET() {
  return Response.json(await zoekbron());
}
