// Het geraamte van elke pagina van Mijn account. Alles van de klant staat binnen Suspense: het vooraf gebouwde deel van de
// pagina is voor iedereen gelijk en bevat niets van wie dan ook. Dat vooraf gebouwde deel is het inlogscherm: wie niet is
// ingelogd, of wiens sessie verlopen is, heeft het meteen, op hetzelfde adres. Wie hier eerder inlogde ziet "Even geduld".
import type { Metadata } from "next";
import { connection } from "next/server";
import { cache, Suspense, type ReactNode } from "react";
import { AccountKader, type AccountDeel } from "@/components/account/AccountKader";
import { InlogScherm, Sessiestand } from "@/components/account/InlogScherm";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { Wacht } from "@/components/ui/Wacht";
import { getMe } from "@/lib/server/account";
import { getInlogwegen } from "@/lib/server/login";
import { INGELOGD } from "@/components/account/sessie";
import { uitloggen } from "./acties";

export const accountMetadata = (title: string): Metadata => ({ title, robots: { index: false, follow: false } });
export const haalKlant = cache(getMe);

async function Inhoud({ deel, inhoud }: { deel: AccountDeel; inhoud: () => Promise<ReactNode> }) {
  await connection(); // ook zonder sleutels van de winkel, want dan leest getMe geen sessie
  const [me, kaarten] = await Promise.all([haalKlant(), inhoud()]);
  return (
    <>
      <Sessiestand ingelogd={!!me} />
      {me && (
        <AccountKader deel={deel} uitloggen={uitloggen}>
          {kaarten}
        </AccountKader>
      )}
    </>
  );
}

/** Zet data-in als hier eerder is ingelogd (INGELOGD in components/account/sessie.ts). Loopt tijdens het laden, dus vóór er iets te zien is. */
const EERDER_IN = `try{if(localStorage.getItem("${INGELOGD}")==="1")document.currentScript.parentNode.dataset.in=""}catch(e){}`;

/** inhoud draait ook zonder klant en moet dan gewoon niets opleveren; zo wachten de vragen aan de winkel niet op elkaar. */
export async function Accountpagina(props: { deel: AccountDeel; inhoud: () => Promise<ReactNode> }) {
  const wegen = await getInlogwegen();
  return (
    <div className="group/account" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: EERDER_IN }} />
      <InlogScherm {...(wegen && { wa: wegen.wa, landen: wegen.countries })} className="inhoud peer group-has-data-[sessie=ja]/account:hidden group-data-in/account:hidden group-has-data-[sessie=nee]/account:block!">
        <Kruimelregel pagina="Inloggen" />
      </InlogScherm>
      <Suspense
        fallback={
          <div className="wacht-account peer-[.inlogscherm]:hidden group-data-in/account:block!">
            {/* De voet komt pas in beeld als hij op zijn plek staat: zo verspringt er niets, hoe lang de pagina ook wordt. */}
            <style>{"body:has([data-in]) .site-footer{visibility:hidden}"}</style>
            {/* Zonder JavaScript werkt inloggen niet: dan staat hier hoe het wel kan. */}
            <noscript>
              <style>{".inlogscherm{display:none!important}.wacht-account{display:block!important}"}</style>
            </noscript>
            <Wacht className="inhoud min-h-dvh py-24 text-center" />
          </div>
        }
      >
        <Inhoud {...props} />
      </Suspense>
    </div>
  );
}
