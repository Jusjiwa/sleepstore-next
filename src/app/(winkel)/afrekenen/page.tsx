import type { Metadata } from "next";
import { Suspense } from "react";
import { Kassa, KassaLaden } from "@/components/afrekenen/Kassa";
import { getMe } from "@/lib/server/account";
import { checkoutInfo } from "@/lib/server/checkout";
import { readSession } from "@/lib/server/session";
import { HOMEPAGE_RECENSIES } from "@/lib/view/recensies";

// De checkout is een functionele pagina en hoort niet in zoekresultaten.
export const metadata: Metadata = { title: "Afrekenen", robots: { index: false, follow: false } };

async function Checkout() {
  // Lukt het ophalen van de klant niet, dan vult hij zijn gegevens zelf in: dat houdt afrekenen nooit tegen.
  const [info, sessie, ik] = await Promise.all([checkoutInfo(), readSession(), getMe().catch(() => null)]);
  const klant = ik ? { voornaam: ik.firstName, achternaam: ik.lastName, telefoon: ik.verifiedPhone ?? ik.phone, email: ik.email, adres: { straat: ik.address.street, wijk: ik.address.district } } : undefined;
  return <Kassa info={info} ingelogd={sessie !== null} klant={klant} recensies={HOMEPAGE_RECENSIES} />;
}

export default function Afrekenpagina() {
  return (
    <Suspense fallback={<KassaLaden />}>
      <Checkout />
    </Suspense>
  );
}
