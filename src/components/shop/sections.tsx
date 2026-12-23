// Secties van de productpagina in de vaste volgorde van de december site: aankoopgedeelte, beige verhaalcontainer,
// de winkel, veelgestelde vragen en andere producten. Alles server-gerenderd; teksten komen als platte tekst binnen.
import Image from "next/image";
import type { ReactNode } from "react";
import type { CategorySlug } from "@/config/structure";
import { SITE } from "@/config/site";
import type { DetailSection, StoryBlock } from "@/lib/catalog/content";
import { ArrowIcon, ChevronIcon, ClockIcon, MailIcon, PhoneIcon, PinIcon, WHATSAPP_GREEN, WhatsAppIcon } from "../Icons";
import { Heading } from "../Heading";

export function Accordion({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-line">
      <summary className="flex min-h-14 items-center justify-between gap-4 py-3 font-display text-lg leading-snug">
        {title}
        <ChevronIcon className="chev h-5 w-5 transition-transform" />
      </summary>
      <div className="pb-5 text-muted">{children}</div>
    </details>
  );
}

export function SpecList({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-2">
      {rows.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="font-bold text-ink">{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Uitklapper met tekst uit de winkel: alinea's en een opsomming. "Materiaal: katoen" krijgt een vet label. */
export function DetailAccordion({ section }: { section: DetailSection }) {
  return (
    <Accordion title={section.title}>
      {section.paragraphs.map((p) => (
        <p key={p} className="mb-3 last:mb-0">
          {p}
        </p>
      ))}
      {section.items.length > 0 && (
        <ul className="grid gap-2">
          {section.items.map((item) => {
            const label = /^([^:]{2,28}):\s+(.+)$/.exec(item);
            return (
              <li key={item} className="flex gap-3">
                <span aria-hidden="true" className="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-muted" />
                <span>{label ? <><strong className="font-bold text-ink">{label[1]}:</strong> {label[2]}</> : item}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Accordion>
  );
}

export interface StoryView extends Omit<StoryBlock, "image"> {
  image: { src: string; alt: string } | null;
}

/** Grote lichtbeige container met afwisselend tekst en beeld. */
export function Story({ blocks }: { blocks: StoryView[] }) {
  if (blocks.length === 0) return null;
  return (
    <section className="shell mt-16 lg:mt-28">
      <div className="rounded-3xl bg-sand px-5 py-10 sm:px-10 lg:px-16 lg:py-20">
        <div className="mx-auto grid max-w-[880px] gap-12 lg:gap-20">
          {blocks.map((block, i) => (
            <article key={block.title} className={`reveal grid items-center gap-6 ${block.image ? "md:grid-cols-2 md:gap-14" : "mx-auto max-w-[560px] text-center"}`}>
              <div className={block.image && i % 2 === 1 ? "md:order-2" : ""}>
                <Heading as="h2" className="text-3xl lg:text-4xl">
                  {block.title}
                </Heading>
                {block.paragraphs.map((p) => (
                  <p key={p} className="mt-4 text-muted">
                    {p}
                  </p>
                ))}
              </div>
              {block.image && (
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand-deep">
                  <Image src={block.image.src} alt={block.image.alt} fill sizes="(min-width: 768px) 420px, 100vw" className="object-cover" />
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export interface FaqItem {
  q: string;
  a: string;
}

/** Vragen die op elke productpagina gelden: afhalen, zaterdagbezorging en betaling. */
export const SHARED_FAQ: FaqItem[] = [
  { q: "Waar kan ik mijn bestelling ophalen?", a: `Je haalt je bestelling op in onze winkel: ${SITE.address.line1} (boven de DA) in Paramaribo. We zijn open van maandag t/m zaterdag, 09:00 tot 21:00. Je krijgt bericht zodra je betaling is ontvangen en je bestelling klaarligt.` },
  { q: "Bezorgen jullie ook?", a: "Ja, uitsluitend binnen Paramaribo en uitsluitend op zaterdag. De bezorgkosten zie je in je bestelling voordat je deze plaatst. Buiten Paramaribo bezorgen we niet; ophalen in de winkel kan altijd." },
  { q: "Hoe betaal ik?", a: "Je betaalt per bankoverschrijving naar onze DSB rekening, in SRD, USD of EUR. Direct na het bestellen zie je het bedrag, het rekeningnummer en je bestelnummer. Daarna stuur je je betaalbewijs eenvoudig via WhatsApp." },
  { q: "Wanneer is mijn bestelling definitief?", a: "Zodra wij je betaling hebben ontvangen. Tot die tijd zijn de artikelen niet definitief voor je gereserveerd. Liever direct afrekenen? Je kunt ook rechtstreeks in onze winkel kopen." },
];

const MAAT_HOESLAKEN = "Meet de breedte en de lengte van je matras. Een hoeslaken van 160/180 × 200 cm past op een matras van 160 tot 180 cm breed. Let ook op de hoogte van je matras: de hoekhoogte staat bij de specificaties. Twijfel je? Stuur ons een WhatsApp bericht, dan denken we met je mee.";
const MAAT_DEKBED = "Voor een eenpersoonsbed kies je 140 × 200 of 140 × 220 cm. Voor een tweepersoonsbed tot 160 cm breed is 200 × 220 cm ruim genoeg; vanaf 180 cm breed raden we 240 × 220 cm aan. Twijfel je? Stuur ons een WhatsApp bericht.";

/** Vragen per categorie. Alleen wat voor elk product in die categorie klopt; productdetails staan in de uitklappers. */
export const CATEGORY_FAQ: Record<CategorySlug, FaqItem[]> = {
  hoeslakens: [
    { q: "Welke maat hoeslaken heb ik nodig?", a: MAAT_HOESLAKEN },
    { q: "Wat is het verschil tussen jersey, percale en satijn?", a: "Jersey is gebreid katoen: zacht, een beetje rekbaar en je hoeft het nooit te strijken. Percale is glad geweven katoen dat koel en fris aanvoelt. Katoensatijn is soepel met een lichte glans, voor een luxe bed." },
  ],
  lakensets: [
    { q: "Wat zit er in een lakenset?", a: "Een hoeslaken, een bovenlaken en twee kussenslopen. De precieze maten per set staan bij de maatkeuze en in de specificaties." },
    { q: "Welke maat moet ik kiezen?", a: "Kies de maat van je matras: de maat in de keuzelijst is de maat van het hoeslaken. Twijfel je? Stuur ons een WhatsApp bericht, dan denken we met je mee." },
  ],
  dekbedden: [{ q: "Welke maat dekbed heb ik nodig?", a: MAAT_DEKBED }],
  dekbedovertrekken: [
    { q: "Welke maat dekbedovertrek heb ik nodig?", a: "Kies dezelfde maat als je dekbed. " + MAAT_DEKBED },
    { q: "Zitten er kussenslopen bij?", a: "Bij de meeste dekbedovertrekken zitten bijpassende kussenslopen. Hoeveel en in welke maat staat bij de maatkeuze en in de specificaties van het product." },
  ],
  kussenslopen: [{ q: "Welke maat hebben de kussenslopen?", a: "De maat staat bij de specificaties van het product. De meeste hoofdkussens in Suriname zijn 50 × 70 cm of 60 × 70 cm." }],
  hoofdkussens: [{ q: "Welk kussen past bij mij?", a: "Dat hangt af van je slaaphouding en van wat je prettig vindt: zacht en vol, of juist stevig. In de winkel kun je alle kussens voelen en uitproberen. Je kunt ons ook een WhatsApp bericht sturen voor advies." }],
  oplegmatrassen: [{ q: "Welke maat moet ik kiezen?", a: "Kies de maat van je matras. Het oplegmatras ligt bovenop je matras, onder het hoeslaken." }],
  "bad-en-beauty": [],
  "gift-vouchers": [
    { q: "Is de gift voucher digitaal?", a: "Nee. Het is een fysieke cadeaukaart die je ophaalt in onze winkel in Hermitage Mall, nadat je betaling is ontvangen." },
    { q: "Tot wanneer is de voucher geldig?", a: "De gift vouchers zijn geldig tot 1 januari 2028." },
  ],
};

export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <section aria-labelledby="faq" className="shell mt-16 grid gap-y-6 lg:mt-28 lg:grid-cols-[1fr_1.8fr] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-3">
      <Heading as="h2" id="faq" className="text-3xl">
        Veelgestelde vragen
      </Heading>
      <div className="border-t border-line lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {items.map((item) => (
          <details key={item.q} className="border-b border-line">
            <summary className="flex min-h-14 items-center justify-between gap-4 py-3 font-display text-lg leading-snug">
              {item.q}
              <ChevronIcon className="chev h-5 w-5 transition-transform" />
            </summary>
            <p className="max-w-[68ch] pb-5 pr-8 text-muted">{item.a}</p>
          </details>
        ))}
      </div>
      <div className="mt-2 lg:col-start-1 lg:row-start-2 lg:mt-0">
        <p className="text-muted">Staat je vraag er niet bij? We helpen je graag persoonlijk verder.</p>
        <ul className="mt-3 grid gap-1 lg:mt-5">
          <li>
            <a href={SITE.whatsapp.url} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-3 lg:min-h-10">
              <WhatsAppIcon className={`h-5 w-5 ${WHATSAPP_GREEN}`} />
              <span className="underline underline-offset-4">WhatsApp</span>
            </a>
          </li>
          <li>
            <a href={`tel:${SITE.phone.tel}`} className="flex min-h-12 items-center gap-3 lg:min-h-10">
              <PhoneIcon className="h-5 w-5 text-muted" />
              <span className="underline underline-offset-4">{SITE.phone.display}</span>
            </a>
          </li>
          <li>
            <a href={`mailto:${SITE.email}`} className="flex min-h-12 items-center gap-3 lg:min-h-10">
              <MailIcon className="h-5 w-5 text-muted" />
              <span className="underline underline-offset-4">{SITE.email}</span>
            </a>
          </li>
          <li>
            <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-3 lg:min-h-10">
              <PinIcon className="h-5 w-5 text-muted" />
              <span className="underline underline-offset-4">
                {SITE.address.line1} (boven de DA), {SITE.address.city}
              </span>
            </a>
          </li>
          <li className="flex min-h-12 items-center gap-3 lg:min-h-10">
            <ClockIcon className="h-5 w-5 text-muted" />
            {SITE.hours}
          </li>
        </ul>
      </div>
    </section>
  );
}

const STORE_POINTS = ["Persoonlijk advies op maat", "Voel de stoffen en probeer de kussens uit", "Makkelijk bereikbaar in Hermitage Mall"];
const STORE_PHOTO = { src: "/products/winkel/sleepstore-winkel-hermitage-mall.webp", width: 2000, height: 1125, alt: "Lachende vrouw met een kussen op een bed in de SleepStore winkel" };

/** "Liever eerst ervaren?": de winkel als reden om te vertrouwen. `compact`: op de productpagina, zonder WhatsApp (die staat eronder bij de vragen). */
export function StoreVisit({ compact = false }: { compact?: boolean }) {
  return (
    <section id="winkel" aria-labelledby="winkel-kop" className={`shell scroll-mt-6 ${compact ? "mt-16 lg:mt-28" : "mt-14 lg:mt-20"}`}>
      <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <figure className={`relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand ${compact ? "" : "lg:aspect-auto lg:self-stretch"}`}>
          <Image src={STORE_PHOTO.src} width={STORE_PHOTO.width} height={STORE_PHOTO.height} alt={STORE_PHOTO.alt} sizes="(min-width: 1024px) 610px, 100vw" className="h-full w-full object-cover object-left" />
        </figure>
        <div>
          <Heading as="h2" id="winkel-kop" className="text-3xl lg:text-4xl">
            Liever eerst ervaren?
          </Heading>
          <p className="mt-3 max-w-md text-lg text-muted">Bezoek onze winkel in Hermitage Mall en ervaar zelf het comfort van ons slaaptextiel.</p>
          <ul className="mt-5 grid gap-2">
            {STORE_POINTS.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <ArrowIcon className="h-5 w-5 text-muted" />
                {point}
              </li>
            ))}
          </ul>
          <div className={`mt-6 grid gap-y-2 whitespace-nowrap sm:grid-cols-[auto_auto] sm:justify-start sm:gap-x-10 ${compact ? "" : "border-t border-line pt-6"}`}>
            <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer" className="-my-[9px] flex min-h-11 items-center gap-3">
              <PinIcon className="h-5 w-5 text-muted" />
              <span className="underline underline-offset-4">
                {SITE.address.line1} ({SITE.address.line2})
              </span>
            </a>
            <a href={`tel:${SITE.phone.tel}`} className="-my-[9px] flex min-h-11 items-center gap-3 max-sm:order-2">
              <PhoneIcon className="h-5 w-5 text-muted" />
              <span className="underline underline-offset-4">{SITE.phone.display}</span>
            </a>
            <p className="flex items-center gap-3 max-sm:order-1">
              <ClockIcon className="h-5 w-5 text-muted" />
              <span className="sm:hidden">Ma t/m za, 09:00 tot 21:00</span>
              <span className="max-sm:hidden">Maandag t/m zaterdag, 09:00 tot 21:00</span>
            </p>
            {!compact && (
              <a href={SITE.whatsapp.url} target="_blank" rel="noopener noreferrer" className="-my-[9px] flex min-h-11 items-center gap-3 max-sm:order-3">
                <WhatsAppIcon className={`h-5 w-5 ${WHATSAPP_GREEN}`} />
                <span className="underline underline-offset-4">WhatsApp ons</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Product structured data: alleen feiten die we zeker weten (naam, beeld, USD prijs). Geen voorraad- of reviewclaims. */
export function ProductJsonLd({ name, description, image, path, lowCents, highCents }: { name: string; description: string; image: string | null; path: string; lowCents: number; highCents: number }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    ...(image ? { image } : {}),
    brand: { "@type": "Brand", name: "SleepStore" },
    offers:
      lowCents === highCents
        ? { "@type": "Offer", priceCurrency: "USD", price: (lowCents / 100).toFixed(2), url: `${SITE.url}${path}` }
        : { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: (lowCents / 100).toFixed(2), highPrice: (highCents / 100).toFixed(2), url: `${SITE.url}${path}` },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
