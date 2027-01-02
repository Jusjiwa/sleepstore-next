import type { Metadata } from "next";
import { Suspense } from "react";
import { INGELOGD } from "@/components/account/sessie";
import { Kassa, KassaLaden } from "@/components/afrekenen/Kassa";
import { INVOER } from "@/components/afrekenen/opslag";
import { MAND_SLEUTEL } from "@/lib/cart";
import type { CheckoutInfo } from "@/lib/checkout-schema";
import { IS_DEMO } from "@/lib/flags";
import { getMe } from "@/lib/server/account";
import { checkoutInfo, liveReady } from "@/lib/server/checkout";
import { getEnv } from "@/lib/server/env";
import { readSession } from "@/lib/server/session";
import { bezorgen } from "@/lib/server/winkelbedragen";
import { HOMEPAGE_RECENSIES } from "@/lib/view/recensies";

// De checkout is een functionele pagina en hoort niet in zoekresultaten.
export const metadata: Metadata = { title: "Afrekenen", robots: { index: false, follow: false } };

async function Checkout() {
  // Lukt het ophalen van de klant niet, dan vult hij zijn gegevens zelf in: dat houdt afrekenen nooit tegen.
  const [info, sessie, ik] = await Promise.all([checkoutInfo(), readSession(), getMe().catch(() => null)]);
  const klant = ik ? { voornaam: ik.firstName, achternaam: ik.lastName, telefoon: ik.verifiedPhone ?? ik.phone, email: ik.email, adres: { straat: ik.address.street, wijk: ik.address.district } } : undefined;
  return <Kassa info={info} ingelogd={sessie !== null} klant={klant} recensies={HOMEPAGE_RECENSIES} />;
}

/** Wat voor elke klant hetzelfde is, voor het formulier in de vooraf gebouwde pagina. Of er echt besteld kan worden en voor welk bedrag zegt checkoutInfo() daarna. */
async function vasteInfo(): Promise<CheckoutInfo> {
  const { kostenUsdCents, koers } = await bezorgen();
  return { demo: IS_DEMO, open: IS_DEMO || liveReady(getEnv()), deliveryCents: kostenUsdCents ?? null, rates: koers, points: null };
}

/**
 * De mand en wat de klant al typte staan alleen in de browser. Dit leest ze al tijdens het laden, nog voor er iets te zien is; wat
 * het zet staat uitgelegd in components/afrekenen/Kassa.tsx. --mand is een schatting van de hoogte van de bestelregels (foto van 80
 * pixels, of naam, variant en aantal als die samen hoger zijn), zodat het formulier eronder niet verspringt als ze komen. Met
 * outerWidth, niet innerWidth: dat laat de browser hier alles al opmaken, en dan staat er eerst alleen een kop in beeld.
 */
const VOORAF = `(function(d,m,i){try{m=JSON.parse(localStorage.getItem("${MAND_SLEUTEL}"))}catch(e){}
if(!Array.isArray(m)||!m.length)return d.dataset.leeg="";
try{i=JSON.parse(sessionStorage.getItem("${INVOER}"));if(localStorage.getItem("${INGELOGD}")==="1")d.dataset.in="";
if(i&&i.ontvangst==="bezorgen")d.dataset.bezorgen=""}catch(e){}
var w=outerWidth,t=w<768?(w-258)/8.4:w<1100?60:21,h=0,
n=function(s,t){var n=1,c=0;s.split(" ").forEach(function(x){if(c&&c+x.length>t){n++;c=0}c+=x.length+1});return n};
m.forEach(function(r){var v=(r&&r.variant||"")+"";h+=33+Math.max(80,24*n((r&&r.name)+"",t)+4+(v?20*n(v.replace(/ (×|cm)/g,"_$1").replace(/× /g,"×_"),t*1.2):0)+(r&&r.qty===1&&/^\\d+ [a-z]+$/i.test(v)?0:20))});
d.style.setProperty("--mand",h+"px")})(document.currentScript.parentNode)`;

export default async function Afrekenpagina() {
  return (
    <div className="group/mand" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: VOORAF }} />
      <Suspense fallback={<KassaLaden info={await vasteInfo()} recensies={HOMEPAGE_RECENSIES} />}>
        <Checkout />
      </Suspense>
    </div>
  );
}
