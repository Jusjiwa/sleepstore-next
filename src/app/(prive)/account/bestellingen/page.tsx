import Link from "next/link";
import { Bestelkaart, GeenBestellingen } from "@/components/account/Bestellingen";
import { bestelling } from "@/components/account/omzetten";
import { winkel } from "@/lib/catalog";
import { getMyPoints, getOrder, getOrders, payHref, payPageHref } from "@/lib/server/account";
import { getShopRates } from "@/lib/server/modules";
import { LINKS } from "@/lib/view/links";
import { Accountpagina, accountMetadata } from "../delen";

export const metadata = accountMetadata("Je bestellingen");

/** Core zet de producten alleen bij één bestelling, niet in de lijst. Daarom halen we er steeds vijf op. */
const PER_KEER = 5;
const MEEST = 50; // zoveel geeft Core er hooguit

async function lijst(vraag: PageProps<"/account/bestellingen">["searchParams"]) {
  const aantal = Math.min(MEEST, Math.max(PER_KEER, Math.ceil(Number((await vraag).aantal) / PER_KEER) * PER_KEER || 0));
  const alle = await getOrders();
  if (alle.length === 0) return <GeenBestellingen href={LINKS.home} />;
  const nu = Math.floor(Date.now() / 1000);
  const deel = alle.slice(0, aantal);
  const [punten, koers, producten, details] = await Promise.all([getMyPoints(), getShopRates(), winkel(), Promise.all(deel.map((o) => getOrder(o.id).catch(() => null)))]);
  return (
    <>
      {deel.map((o, i) => (
        <Bestelkaart key={o.id} bestelling={bestelling(o, details[i], { punten, koers, winkel: producten, betaalHref: payHref(o), terughaalHref: payPageHref(o), nu })} />
      ))}
      {alle.length > aantal && (
        <Link href={`${LINKS.account}/bestellingen?aantal=${aantal + PER_KEER}`} scroll={false} prefetch={false} className="knop justify-self-start bg-paper text-ink inset-ring inset-ring-ink muis:bg-sand active:bg-sand max-md:w-full">
          Toon meer
        </Link>
      )}
    </>
  );
}

export default function Pagina({ searchParams }: PageProps<"/account/bestellingen">) {
  return <Accountpagina deel="bestellingen" inhoud={() => lijst(searchParams)} />;
}
