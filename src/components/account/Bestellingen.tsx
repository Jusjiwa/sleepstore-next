import type { ReactNode } from "react";
import { DownloadIcon, UploadIcon } from "../Icons";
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
  staat: "open" | "bewijs" | "betaald" | "vervallen";
  producten: { naam: string; variant?: string; foto: string | null }[];
  totaalCents: number;
  /** Spaarpunten van deze bestelling; 0: geen regel. */
  punten: number;
  /** Adres van het betaalscherm, met sleutel. */
  betaalHref?: string;
  /** Alleen als er een factuur is. */
  factuurHref?: string;
}

const STAAT: Record<AccountBestelling["staat"], string> = {
  open: "Je betaling is nog niet binnen.",
  bewijs: "We controleren je betaling.",
  betaald: "Je betaling is binnen.",
  vervallen: "Deze bestelling is vervallen.",
};

export const Puntenregel = ({ children }: { children: ReactNode }) => (
  <p className="letter-klein flex items-center gap-1.5">
    <VarkenRondje />
    {children}
  </p>
);

const IcoonLink = ({ href, teken, download, children }: { href: string; teken: ReactNode; download?: boolean; children: ReactNode }) => (
  // Gewone link: het is een bestand of het betaalscherm met sleutel, en die laden we niet vooraf.
  <a href={href} download={download} className="letter-klein inline-flex min-h-11 shrink-0 items-center gap-1">
    {teken}
    <span className="streep">{children}</span>
  </a>
);

export function Bestelkaart({ bestelling: b }: { bestelling: AccountBestelling }) {
  const betalen = b.betaalHref && (b.staat === "open" || b.staat === "bewijs");
  return (
    <AccountKaart
      kop={`Bestelling ${b.nummer}`}
      onder={`${b.datum} · ${b.bron === "winkel" ? "In de winkel" : "Online"}`}
      rechts={
        b.staat === "betaald" &&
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
        {betalen && (
          <div className="mt-4 grid justify-items-start md:mt-0 md:justify-items-end">
            {b.staat === "open" && (
              <KnopLink href={b.betaalHref!} prefetch={false} className="max-md:w-full">
                Nu betalen
              </KnopLink>
            )}
            <IcoonLink href={`${b.betaalHref}#betaalbewijs`} teken={<UploadIcon className="size-4" />}>
              {b.staat === "open" ? "Betaalbewijs uploaden" : "Betaalbewijs bekijken"}
            </IcoonLink>
          </div>
        )}
      </div>
      <ul className="mt-4 grid gap-4 border-b border-line pb-4 md:mt-4 md:gap-6 md:pb-6">
        {b.producten.map((p, i) => (
          <li key={i} className="flex items-center gap-4">
            <MandFoto src={p.foto} className="size-15 md:size-17" />
            <div className="min-w-0">
              <p className="letter-knop">{p.naam}</p>
              {p.variant && <p className="letter-klein mt-1 text-muted">{p.variant}</p>}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 max-md:flex-col max-md:items-start">
        <p className="[&>span]:font-bold [&>span>span]:font-medium">
          <Muntprijs cents={b.totaalCents} className="text-knop" />
        </p>
        {b.punten > 0 && b.staat !== "vervallen" && <Puntenregel>{`${b.punten} punten ${b.staat === "betaald" ? "erbij" : "onderweg"}`}</Puntenregel>}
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
