// Het geraamte van elke pagina van Mijn account. Alles van de klant staat binnen Suspense: het vooraf gebouwde deel van de
// pagina is voor iedereen gelijk en bevat niets van wie dan ook. Wie niet is ingelogd, of wiens sessie verlopen is, krijgt
// het inlogscherm op hetzelfde adres.
import type { Metadata } from "next";
import { connection } from "next/server";
import { cache, Suspense, type ReactNode } from "react";
import { AccountKader, type AccountDeel } from "@/components/account/AccountKader";
import { InlogScherm } from "@/components/account/InlogScherm";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { getMe } from "@/lib/server/account";
import { loginStep } from "@/lib/server/login";
import { uitloggen } from "./acties";

export const accountMetadata = (title: string): Metadata => ({ title, robots: { index: false, follow: false } });
export const haalKlant = cache(getMe);

async function Inhoud({ deel, inhoud }: { deel: AccountDeel; inhoud: () => Promise<ReactNode> }) {
  await connection(); // ook zonder sleutels van de winkel, want dan leest getMe geen sessie
  const [me, kaarten] = await Promise.all([haalKlant(), inhoud()]);
  if (me) {
    return (
      <AccountKader deel={deel} uitloggen={uitloggen}>
        {kaarten}
      </AccountKader>
    );
  }
  const wegen = await loginStep({ step: "methods" });
  return (
    <div className="inhoud">
      <Kruimelregel pagina="Inloggen" />
      <InlogScherm {...(wegen.ok && wegen.step === "methods" && { wa: wegen.wa, landen: wegen.countries })} />
    </div>
  );
}

/** inhoud draait ook zonder klant en moet dan gewoon niets opleveren; zo wachten de vragen aan de winkel niet op elkaar. */
export const Accountpagina = (props: { deel: AccountDeel; inhoud: () => Promise<ReactNode> }) => (
  <Suspense
    fallback={
      <>
        {/* De voet komt pas in beeld als hij op zijn plek staat: zo verspringt er niets, hoe lang de pagina ook wordt. */}
        <style>{".site-footer{visibility:hidden}"}</style>
        <p role="status" className="inhoud letter-tekst min-h-dvh py-24 text-center text-muted">
          Even geduld
        </p>
      </>
    }
  >
    <Inhoud {...props} />
  </Suspense>
);
