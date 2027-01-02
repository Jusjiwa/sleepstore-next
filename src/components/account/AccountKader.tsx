// Mijn account: kop, menu en de kaarten ernaast. Telefoon: het menu is een regel met tabbladen.
import Link from "next/link";
import type { ReactNode } from "react";
import { LINKS } from "@/lib/view/links";
import { Heading } from "../Heading";
import { Kruimelregel } from "../ui/Kruimelregel";

export const ACCOUNT_MENU = { punten: { naam: "Punten", href: LINKS.account }, bestellingen: { naam: "Bestellingen", href: `${LINKS.account}/bestellingen` }, gegevens: { naam: "Gegevens", href: `${LINKS.account}/gegevens` } } as const;
export type AccountDeel = keyof typeof ACCOUNT_MENU;

/** uitloggen: een server action; de knop is een gewoon formulier en werkt dus ook zonder script. */
export function AccountKader({ deel, uitloggen, children }: { deel: AccountDeel; uitloggen: () => void | Promise<void>; children: ReactNode }) {
  const rij = "flex items-center max-md:min-h-11 max-md:border-b-2 max-md:border-transparent md:min-h-12 md:border-b md:border-line md:text-tekst";
  return (
    <div className="inhoud">
      {deel === "punten" ? <Kruimelregel pagina="Mijn account" /> : <Kruimelregel tussen={[{ naam: "Mijn account", href: LINKS.account }]} pagina={ACCOUNT_MENU[deel].naam} />}
      <Heading as="h1" className="letter-sectie mt-1 md:mt-3">
        Mijn account
      </Heading>
      <div className="mt-6 grid gap-6 md:mt-10 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10 kop:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Mijn account" className="text-knop font-medium max-md:flex max-md:gap-4 max-md:overflow-x-auto max-md:whitespace-nowrap max-md:shadow-[inset_0_-1px_0_var(--color-line)]">
          {Object.entries(ACCOUNT_MENU).map(([sleutel, { naam, href }]) => (
            <Link key={sleutel} href={href} aria-current={sleutel === deel ? "page" : undefined} className={`${rij} ${sleutel === deel ? "font-bold max-md:border-ink!" : "text-muted muis:text-ink"}`}>
              {naam}
            </Link>
          ))}
          <form action={uitloggen}>
            <button type="submit" className={`${rij} w-full text-left text-muted muis:text-ink`}>
              Uitloggen
            </button>
          </form>
        </nav>
        <div className="grid min-w-0 content-start gap-4 md:gap-6">{children}</div>
      </div>
    </div>
  );
}

/** Witte kaart met een lijn. rechts staat op de regel van de kop. */
export const AccountKaart = ({ kop, onder, rechts, children }: { kop: string; onder?: string; rechts?: ReactNode; children: ReactNode }) => (
  <section aria-label={kop} className="rounded-xl border border-line px-4 py-6 md:p-8">
    <div className="flex items-start justify-between gap-3">
      <Heading className="min-w-0 flex-1 font-display text-titel md:text-2xl md:leading-8">{kop}</Heading>
      {rechts}
    </div>
    {onder && <p className="letter-klein mt-1 text-muted">{onder}</p>}
    {children}
  </section>
);
