// Controlepagina: elk gedeeld onderdeel in elke toestand. Alleen in de demo; in productie bestaat deze pagina niet.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Bronregel } from "@/components/blokken/Bronregel";
import { Filmblok } from "@/components/blokken/Filmblok";
import { KaartenRij } from "@/components/blokken/KaartenRij";
import { Productblok } from "@/components/blokken/Productblok";
import { NaamKaart, ProductblokKaart, ShopTegel } from "@/components/blokken/ProductblokKaart";
import { Recensieblok } from "@/components/blokken/Recensieblok";
import { Recensiekaart } from "@/components/blokken/Recensiekaart";
import { RecensieScore } from "@/components/blokken/RecensieScore";
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { Winkelkaart } from "@/components/blokken/Winkelkaart";
import { ChevronRightIcon } from "@/components/Icons";
import { Kleurbolletjes } from "@/components/ui/Kleurbolletjes";
import { Knop, KnopLink, TekstLink } from "@/components/ui/Knop";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { SluitKnop } from "@/components/ui/SluitKnop";
import { TelefoonVeld } from "@/components/ui/TelefoonVeld";
import { KeuzeVeld, TekstVeld } from "@/components/ui/Velden";
import { AlleVragen, NogNodig } from "@/components/ui/Vragen";
import { WhatsAppKnop } from "@/components/ui/WhatsAppKnop";
import { ZoekVeld } from "@/components/ui/ZoekVeld";
import { IS_DEMO } from "@/lib/flags";
import { TEGELS } from "@/lib/view/beelden";
import { LAKENSETS_BLOK, PARTNER, SIERKUSSENS_BLOK, SLAAPKAMER_TEGELS } from "@/lib/view/home";
import { hoofdkussens, lakensets, sierkussens } from "@/lib/view/producten";
import { HOMEPAGE_RECENSIES, RECENSIES } from "@/lib/view/recensies";
import type { CardProduct, Kleur } from "@/lib/view/types";
import { HOMEPAGE_VRAGEN } from "@/lib/view/vragen";
import { Heading } from "@/components/Heading";

export const metadata: Metadata = { title: "Onderdelen", robots: { index: false, follow: false } };

const KLEUREN = ["ink", "muted", "field", "edge", "line", "sand-deep", "sand", "paper", "action", "action-hover", "selected", "selected-tint", "whatsapp", "ok", "accent", "bottle", "oker", "soldout", "dcb", "ginger", "mallard"];
const LETTERS = ["letter-hero", "letter-blok", "letter-sectie", "letter-product", "letter-kaart", "letter-titel", "letter-prijs", "letter-tekst", "letter-knop", "letter-klein"];
const BOLLETJES: Kleur[] = [
  { naam: "Wit", hex: "#ffffff" },
  { naam: "Taupe", hex: "#a39a8f" },
  { naam: "Roze", hex: "#dcb9b4", uitverkocht: true },
  { naam: "Donkergroen", hex: "#3c4a3e" },
  { naam: "Antraciet", hex: "#45474b" },
  { naam: "Zwart", hex: "#1f1c18" },
  { naam: "Crème", hex: "#efe6d2" },
  { naam: "Blauw", hex: "#5b7c99" },
];

const Deel = ({ titel, children }: { titel: string; children: ReactNode }) => (
  <section className="inhoud sectie">
    <Heading className="letter-titel mb-6 border-b border-line pb-2">{titel}</Heading>
    {children}
  </section>
);
const Toestand = ({ naam, children, className = "" }: { naam: string; children: ReactNode; className?: string }) => (
  <div className={`grid content-start justify-items-start gap-2 ${className}`}>
    {children}
    <p className="letter-klein text-muted">{naam}</p>
  </div>
);

export default async function Ontwikkel() {
  if (!IS_DEMO || process.env.VERCEL_ENV === "production") notFound();
  const [kussens, sets] = await Promise.all([hoofdkussens(), lakensets()]);
  const voorbeeld: CardProduct = { ...kussens[0], kleuren: BOLLETJES.slice(0, 4) };
  const lang = RECENSIES.find((r) => r.naam === "Blom-Widjaja Gina")!;
  return (
    <>
      <div className="inhoud">
        <Kruimelregel tussen={[{ naam: "Lakensets", href: "/lakensets" }]} pagina="Onderdelen" />
        <Heading as="h1" className="letter-sectie pt-6">Onderdelen</Heading>
      </div>

      <Deel titel="Kleuren">
        <ul className="grid grid-cols-3 gap-4 md:grid-cols-7">
          {KLEUREN.map((k) => (
            <li key={k} className="letter-klein text-muted">
              <span className="mb-1 block h-14 rounded-xl border border-line" style={{ backgroundColor: `var(--color-${k})` }} />
              {k}
            </li>
          ))}
        </ul>
      </Deel>

      <Deel titel="Letters">
        <ul className="grid grid-cols-1 gap-4">
          {LETTERS.map((l) => (
            <li key={l}>
              <span className="letter-klein text-muted">{l}</span>
              <p className={`${l} overflow-x-clip whitespace-nowrap`}>{l === "letter-prijs" ? "3.861" : "Beddengoed voor de tropen"}</p>
            </li>
          ))}
        </ul>
      </Deel>

      <Deel titel="Knoppen">
        <div className="grid gap-6 sm:grid-cols-2 kop:grid-cols-4">
          <Toestand naam="Hoofdknop">
            <Knop>In winkelmand</Knop>
          </Toestand>
          <Toestand naam="Bezig">
            <Knop bezig>In winkelmand</Knop>
          </Toestand>
          <Toestand naam="Niet te gebruiken">
            <Knop disabled>In winkelmand</Knop>
          </Toestand>
          <Toestand naam="Als link">
            <KnopLink href="/lakensets">Bekijk lakensets</KnopLink>
          </Toestand>
          <Toestand naam="Tweede knop">
            <Knop soort="tweede">Verder winkelen</Knop>
          </Toestand>
          <Toestand naam="Tweede knop, bezig">
            <Knop soort="tweede" bezig>
              Verder winkelen
            </Knop>
          </Toestand>
          <Toestand naam="Tekstlink">
            <TekstLink href="/dekbedden" className="letter-tekst">
              Bekijk het dekbed
            </TekstLink>
          </Toestand>
          <Toestand naam="Sluitknop">
            <SluitKnop />
          </Toestand>
          <Toestand naam="Groot, volle breedte (productpagina)" className="w-full sm:col-span-2">
            <Knop groot>In winkelmand</Knop>
          </Toestand>
        </div>
      </Deel>

      <Deel titel="WhatsApp knop">
        <div className="grid gap-6 sm:grid-cols-2 kop:grid-cols-4">
          <Toestand naam="Gewoon">
            <WhatsAppKnop />
          </Toestand>
          <Toestand naam="Klein, 44">
            <WhatsAppKnop maat="klein" tekst="Stel je vraag" />
          </Toestand>
          <Toestand naam="Bezig">
            <WhatsAppKnop bezig />
          </Toestand>
          <Toestand naam="Groot, volle breedte" className="w-full">
            <WhatsAppKnop maat="groot" vol tekst="Stuur een seintje" />
          </Toestand>
        </div>
      </Deel>

      <Deel titel="Velden">
        <div className="grid items-start gap-4 md:grid-cols-3 md:gap-6">
          <TekstVeld id="v-leeg" label="Voornaam" autoComplete="off" />
          <TekstVeld id="v-goed" label="Voornaam, goed" defaultValue="Anita" goed autoComplete="off" />
          <TekstVeld id="v-fout" label="Achternaam, fout" fout="Vul je achternaam in." autoComplete="off" />
          <KeuzeVeld id="v-keuze" label="Maat" leeg="Kies je maat" opties={[{ waarde: "160", naam: "160 × 200 cm" }, { waarde: "180", naam: "180 × 200 cm" }, { waarde: "200", naam: "200 × 200 cm, uitverkocht", uit: true }]} />
          <KeuzeVeld id="v-keuze-goed" label="Maat, gekozen" defaultValue="180" opties={[{ waarde: "160", naam: "160 × 200 cm" }, { waarde: "180", naam: "180 × 200 cm" }]} />
          <KeuzeVeld id="v-keuze-fout" label="Maat, fout" leeg="Kies je maat" defaultValue="" fout="Kies eerst je maat." opties={[{ waarde: "160", naam: "160 × 200 cm" }]} />
          <TelefoonVeld id="v-tel" />
          <TelefoonVeld id="v-tel-goed" label="Telefoonnummer, goed" beginNummer="0000000" goed />
          <TelefoonVeld id="v-tel-fout" label="Telefoonnummer, fout" beginNummer="0000" fout="Vul je hele nummer in: een Surinaams nummer heeft 6 of 7 cijfers." />
          <ZoekVeld id="v-zoek" />
        </div>
      </Deel>

      <Deel titel="Vragen">
        <div className="grid gap-10 kop:grid-cols-2">
          <Toestand naam="Groot, eerste open" className="[&>div]:w-full">
            <AlleVragen vragen={HOMEPAGE_VRAGEN.slice(0, 4)} eersteOpen />
          </Toestand>
          <Toestand naam="Compact" className="[&>div]:w-full">
            <AlleVragen vragen={HOMEPAGE_VRAGEN.slice(0, 4)} vorm="compact" />
          </Toestand>
        </div>
      </Deel>

      <Deel titel="Kaart in een productblok">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 vol:grid-cols-4">
          <ProductblokKaart product={kussens[0]} />
          <ProductblokKaart product={{ ...kussens[1], voorraad: "uitverkocht", mandregel: null }} />
          <ProductblokKaart product={{ ...kussens[2], beeld: null, prijsSrd: null, mandregel: null }} />
          <NaamKaart naam="Hoeslakens" href="/hoeslakens" beeld={TEGELS.hoeslakens} />
          <ShopTegel tekst="Shop hoofdkussens" href="/hoofdkussens" />
        </div>
      </Deel>

      <Deel titel="Winkelkaart">
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-x-6 vol:grid-cols-4">
          <Winkelkaart product={voorbeeld} />
          <Winkelkaart product={{ ...voorbeeld, voorraad: "bijna-uitverkocht", kleuren: BOLLETJES }} />
          <Winkelkaart product={{ ...voorbeeld, voorraad: "uitverkocht", mandregel: null }} />
          <Winkelkaart product={{ ...voorbeeld, beeld: null, kleuren: [] }} />
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <Toestand naam="Kleurbolletjes, past">
            <Kleurbolletjes kleuren={BOLLETJES.slice(0, 3)} />
          </Toestand>
          <Toestand naam="Kleurbolletjes, past niet">
            <Kleurbolletjes kleuren={BOLLETJES} />
          </Toestand>
          <Toestand naam="Iets ontbreekt">
            <NogNodig>Foto nog nodig</NogNodig>
          </Toestand>
        </div>
      </Deel>

      <Deel titel="Recensies">
        <div className="grid grid-cols-1 gap-6">
          <Toestand naam="Score onder een titel">
            <RecensieScore />
          </Toestand>
          <Toestand naam="Score in een regel, met link (alleen desktop)" className="max-md:hidden">
            <RecensieScore plek="regel" />
          </Toestand>
          <Toestand naam="Score zonder klanten">
            <RecensieScore klanten={false} />
          </Toestand>
          <div className="flex flex-wrap gap-6">
            {["Facebook, april 2026", "Google, april 2026", "Winkel, april 2026", "sleepstore.sr", "Trustindex, april 2026"].map((b) => (
              <Bronregel key={b} bron={b} />
            ))}
          </div>
          <div className="grid gap-6 md:grid-cols-2 kop:grid-cols-3">
            <Recensiekaart recensie={RECENSIES[3]} />
            <Recensiekaart recensie={lang} />
          </div>
        </div>
      </Deel>

      <Deel titel="Kruimelregel">
        <Kruimelregel pagina="Contact" />
        <Kruimelregel tussen={[{ naam: "Hoofdkussens", href: "/hoofdkussens" }]} pagina="Memory Foam Pillow" />
      </Deel>

      <div className="inhoud sectie letter-klein flex items-center gap-1 text-muted">
        Hele blokken <ChevronRightIcon className="size-4" />
      </div>
      <Productblok titel="Zonder beeldvlak" kleur="dcb" producten={kussens} shop={{ tekst: "Shop hoofdkussens", href: "/hoofdkussens" }} />
      <Productblok {...SIERKUSSENS_BLOK} kleur="ginger" producten={sierkussens()} naamregels={2} shop={{ tekst: "Shop sierkussens", href: "/sierkussens" }} />
      <Productblok {...LAKENSETS_BLOK} kleur="mallard" producten={sets} naamregels={3} shop={{ tekst: "Shop lakensets", href: "/lakensets" }} />
      <KaartenRij titel="Rij met namen" tegels={SLAAPKAMER_TEGELS} shop={{ tekst: "Shop beddengoed", href: "/hoeslakens" }} />
      <Filmblok {...PARTNER} demo />
      <Recensieblok recensies={HOMEPAGE_RECENSIES} />
      <Winkelblok />
    </>
  );
}
