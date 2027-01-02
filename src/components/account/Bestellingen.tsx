import type { ComponentProps, ReactNode } from "react";
import { BestandIcon, DownloadIcon, UploadIcon } from "../Icons";
import { dollars, formatSrd } from "@/lib/money";
import { Muntprijs, MandFoto } from "../mand/Winkelmand";
import { KnopLink } from "../ui/Knop";
import { VarkenRondje } from "../ui/Spaarvarken";
import { AccountKaart } from "./AccountKader";

export interface AccountBestelling {
  nummer: string;
  /** "29 december 2026" */
  datum: string;
  bron: "online" | "winkel";
  /** open: nog geen betaling. bewijs: betaalbewijs gestuurd, wordt gecontroleerd. vervallen: geannuleerd. */
  staat: "open" | "bewijs" | "betaald" | "vervallen" | "terugbetaald";
  /** aantal staat alleen in beeld als het er meer dan één zijn. */
  producten: { naam: string; variant?: string; aantal?: number; foto: string | null }[];
  /** null: geen dollarbedrag, dan staat er geen bedrag. */
  totaalCents: number | null;
  /** Het SRD bedrag dat bij deze bestelling hoort. null: niet vastgelegd, dan alleen dollars. Weggelaten: de gewone koers. */
  srd?: number | null;
  /** Spaarpunten van deze bestelling; 0: geen regel. */
  punten: number;
  /** De punten zijn nog niet te gebruiken. Weggelaten: alleen zolang de betaling niet binnen is. */
  onderweg?: boolean;
  /** "100 punten gebruikt, SRD 195 korting" */
  gebruikt?: string;
  /** /api/account/betalen/…: stuurt door naar het betaalscherm. */
  betaalHref?: string;
  /** Vervallen, maar terug te halen: het betaalscherm met de knop daarvoor. */
  terughaalHref?: string;
  /** Het eigen betaalbewijs. */
  bewijsHref?: string;
  /** Alleen als er een factuur is. */
  factuurHref?: string;
}

const STAAT: Record<AccountBestelling["staat"], string> = {
  open: "Je betaling is nog niet binnen.",
  bewijs: "We controleren je betaling.",
  betaald: "Je betaling is binnen.",
  vervallen: "Deze bestelling is vervallen.",
  terugbetaald: "Deze bestelling is terugbetaald.",
};

export const Puntenregel = ({ children }: { children: ReactNode }) => (
  <p className="letter-klein flex items-center gap-1.5">
    <VarkenRondje />
    {children}
  </p>
);

const IcoonLink = ({ href, teken, children, ...rest }: { href: string; teken: ReactNode; children: ReactNode } & Pick<ComponentProps<"a">, "download" | "target">) => (
  // Gewone link: het is een bestand of het betaalscherm met sleutel, en die laden we niet vooraf.
  <a href={href} {...rest} className="letter-klein inline-flex min-h-11 shrink-0 items-center gap-1">
    {teken}
    <span className="streep">{children}</span>
  </a>
);

export function Bestelkaart({ bestelling: b }: { bestelling: AccountBestelling }) {
  const open = b.staat === "open" && b.betaalHref;
  return (
    <AccountKaart
      kop={`Bestelling ${b.nummer}`}
      onder={`${b.datum} · ${b.bron === "winkel" ? "In de winkel" : "Online"}`}
      rechts={
        b.factuurHref && (
          <span className="-my-2">
            <IcoonLink href={b.factuurHref} download teken={<DownloadIcon className="size-4" />}>
              Factuur downloaden
            </IcoonLink>
          </span>
        )
      }
    >
      <div className="mt-4 md:mt-6 md:flex md:items-center md:justify-between md:gap-6">
        <p className="letter-tekst text-muted">{STAAT[b.staat]}</p>
        {(open || b.terughaalHref || b.bewijsHref) && (
          <div className="mt-4 grid shrink-0 justify-items-start md:mt-0 md:justify-items-end">
            {open ? (
              <>
                <a href={b.betaalHref} className="knop bg-action text-ink muis:bg-action-hover active:bg-action-hover max-md:w-full">
                  Nu betalen
                </a>
                <IcoonLink href={`${b.betaalHref}#betaalbewijs`} teken={<UploadIcon className="size-4" />}>
                  Betaalbewijs uploaden
                </IcoonLink>
              </>
            ) : b.terughaalHref ? (
              <a href={b.terughaalHref} className="knop bg-paper text-ink inset-ring inset-ring-ink muis:bg-sand active:bg-sand max-md:w-full">
                Bestelling terughalen
              </a>
            ) : (
              <IcoonLink href={b.bewijsHref!} target="_blank" teken={<BestandIcon className="size-4" />}>
                Betaalbewijs bekijken
              </IcoonLink>
            )}
          </div>
        )}
      </div>
      <ul className="mt-4 grid gap-4 border-b border-line pb-4 empty:hidden md:mt-4 md:gap-6 md:pb-6">
        {b.producten.map((p, i) => (
          <li key={i} className="flex items-center gap-4">
            <MandFoto src={p.foto} className="size-15 md:size-17" />
            <div className="min-w-0">
              <p className="letter-knop">{p.naam}</p>
              {(p.variant || (p.aantal ?? 1) > 1) && <p className="letter-klein mt-1 text-muted">{[p.variant, (p.aantal ?? 1) > 1 && `${p.aantal} stuks`].filter(Boolean).join(", ")}</p>}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 max-md:flex-col max-md:items-start">
        {b.totaalCents !== null && (
          <p className="[&>span]:font-bold [&>span>span]:font-medium">
            {b.srd === undefined ? (
              <Muntprijs cents={b.totaalCents} className="text-knop" />
            ) : (
              <span className="whitespace-nowrap text-knop">
                {b.srd === null ? dollars(b.totaalCents) : formatSrd(b.srd)} {b.srd !== null && <span className="letter-klein text-muted">({dollars(b.totaalCents)})</span>}
              </span>
            )}
          </p>
        )}
        <div className="grid gap-1 empty:hidden lg:justify-items-end">
          {b.gebruikt && <Puntenregel>{b.gebruikt}</Puntenregel>}
          {b.punten > 0 && <Puntenregel>{`${b.punten} ${b.punten === 1 ? "punt" : "punten"} ${(b.onderweg ?? b.staat !== "betaald") ? "onderweg" : "erbij"}`}</Puntenregel>}
        </div>
      </div>
    </AccountKaart>
  );
}

/** Nog niets gekocht. LET OP: niet getekend, eigen tekst. */
export const GeenBestellingen = ({ href }: { href: string }) => (
  <AccountKaart kop="Bestellingen">
    <p className="letter-tekst mt-4 text-muted">Je hebt nog geen bestellingen.</p>
    <KnopLink href={href} soort="tweede" className="mt-4">
      Verder winkelen
    </KnopLink>
  </AccountKaart>
);
