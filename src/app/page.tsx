// Homepage: bovenaan de bedwijzer (bed in lagen, naar voorbeeld van Smulders Textiel, eigen tekening), daarna de voordelen,
// alle categorieën, populaire en nieuwe producten, zo bestel je, de winkel en de veelgestelde vragen. Geen slider.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/config/structure";
import { SITE } from "@/config/site";
import { familyViews } from "@/lib/catalog";
import { categoryImages } from "@/lib/catalog/category-image";
import { Bedwijzer } from "@/components/shop/Bedwijzer";
import { Slider } from "@/components/shop/Slider";
import { FamilyCard } from "@/components/shop/FamilyCard";
import { Faq, SHARED_FAQ, StoreVisit } from "@/components/shop/sections";
import { CUSTOMERS, StoreReviews } from "@/components/StoreReviews";
import { ArrowIcon, BankIcon, ChevronRightIcon, StoreIcon, TruckIcon } from "@/components/Icons";
import { Heading } from "@/components/Heading";

export const metadata: Metadata = { alternates: { canonical: "/" } };


const USPS = [
  { icon: StoreIcon, title: "Voel en test in de winkel", text: "Probeer alles zelf uit en krijg persoonlijk slaapadvies." },
  { icon: TruckIcon, title: "Afhalen of bezorgen", text: "Haal op in de winkel of ontvang zaterdag bezorging in Paramaribo." },
  { icon: BankIcon, title: "Betalen zoals jij wilt", text: `Overboeken via ${SITE.bank.name} in SRD, USD of EUR, of betaal in de winkel.` },
];

const STEPS = [
  { title: "Kies je product", text: "Kies kleur en maat en zet het in je winkelmand." },
  { title: "Betaal per bank", text: `Overboeken via ${SITE.bank.name}, in SRD, USD of EUR.` },
  { title: "Haal af of laat bezorgen", text: "Ophalen in Hermitage Mall, of bezorging op zaterdag in Paramaribo." },
];

export default async function Home() {
  const [images, all] = await Promise.all([categoryImages(), familyViews()]);
  // Verkoopcijfers uit WooCommerce (total_sales), opgeteld over de kleuren van een product.
  const sales = (v: (typeof all)[number]) => v.swatches.reduce((n, s) => n + s.product.totalSales, 0);
  const best = all.filter((v) => v.inStock && v.family.category !== "gift-vouchers").sort((a, b) => sales(b) - sales(a)).slice(0, 8);
  const fresh = all.filter((v) => v.inStock && !best.slice(0, 4).includes(v) && v.swatches.some((s) => s.product.wooCategories.includes("nieuw"))).slice(0, 8);

  return (
    <>
      <section className="shell pt-4 lg:pt-8">
        {/* Bovenaan de bedwijzer: het bed in lagen, elke laag linkt naar een categorie. Tekst en tekening, dus direct in beeld. */}
        <div className="rounded-2xl bg-sand px-5 py-8 sm:px-10 lg:grid lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-6 lg:px-14 lg:py-10">
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <StoreReviews />
              <span>
                en <strong>{CUSTOMERS} tevreden</strong> klanten!
              </span>
            </div>
            <Heading as="h1" lines={["Slaap heerlijk,", "elke nacht."]} className="text-[2.75rem] leading-[1.05] sm:text-5xl xl:text-[4rem]" />
            <p className="mt-5 max-w-md text-lg text-muted">
              Welk beddengoed zoek jij? Tik op een laag van het bed. Bestel online en haal gratis op in Hermitage Mall, of laat het zaterdag bezorgen.
            </p>
            <div className="mt-7 flex flex-wrap gap-3 max-lg:hidden">
              <a href="#categorieen" className="btn-cta inline-flex h-14 items-center gap-2 px-7">
                Bekijk het assortiment
                <ArrowIcon />
              </a>
              <a href="#winkel" className="btn-outline inline-flex h-14 items-center px-7">
                Bezoek de winkel
              </a>
            </div>
          </div>
          <div className="max-lg:mt-6">
            <Bedwijzer />
          </div>
        </div>
        <ul className="mt-4 grid gap-3 lg:grid-cols-3 lg:gap-6">
          {USPS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3.5 rounded-2xl border border-line bg-paper px-5 py-3">
              <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand">
                <Icon className="h-5 w-5 text-ink" />
              </span>
              <span className="leading-snug">
                <span className="block font-bold">{title}</span>
                <span className="text-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section id="categorieen" aria-labelledby="categorieen-kop" className="shell scroll-mt-6 pt-14 lg:pt-20">
        <Heading as="h2" id="categorieen-kop" className="text-3xl lg:text-4xl">Waar ben je naar op zoek?</Heading>
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-5">
          {CATEGORIES.map((c, i) => (
            <li key={c.slug}>
              <Link href={`/${c.slug}`} className="group block">
                <div className="card-zoom relative aspect-square overflow-hidden rounded-2xl bg-sand">
                  {images[c.slug] && <Image src={images[c.slug]!.src} alt="" fill sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw" loading={i < 2 ? "eager" : "lazy"} className="object-cover" />}
                </div>
                <p className="mt-3 flex items-center justify-between gap-2 font-display text-lg leading-tight [overflow-wrap:anywhere] sm:text-xl">
                  {c.title}
                  <ChevronRightIcon className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-1" />
                </p>
              </Link>
            </li>
          ))}
          <li>
            <a href="#winkel" className="flex aspect-square flex-col justify-end rounded-2xl bg-ink p-5 text-paper">
              <span className="font-display text-xl sm:text-2xl">Onze winkel</span>
              <span className="mt-1 text-paper/75">Hermitage Mall, Unit 54</span>
            </a>
          </li>
        </ul>
      </section>

      {/* Bestsellers: de meest verkochte producten die nu te bestellen zijn, in een rij die je opzij schuift. */}
      <Slider title="Onze bestsellers" id="populair">
        {best.map((v, i) => (
          <FamilyCard key={v.family.slug} view={v} detail badge={i === 0 ? "Meest verkocht" : undefined} />
        ))}
      </Slider>

      {fresh.length > 0 && (
        <Slider title="Nieuw in de winkel" id="nieuw">
          {fresh.map((v) => (
            <FamilyCard key={v.family.slug} view={v} detail />
          ))}
        </Slider>
      )}

      <section className="shell pt-14 lg:pt-20" aria-labelledby="bestellen">
        {/* Het ene donkere vlak op de pagina: het breekt het ritme van wit en zand en trekt het oog naar hoe bestellen werkt. */}
        <div className="rounded-3xl bg-ink px-5 py-10 text-paper sm:px-10 lg:px-16 lg:py-14">
          <Heading as="h2" id="bestellen" className="text-3xl text-paper lg:text-4xl">Zo bestel je</Heading>
          <ol className="mt-6 grid gap-6 sm:grid-cols-3 sm:gap-8">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-4 sm:block">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-action font-bold text-ink tabular-nums">{i + 1}</span>
                <span className="block">
                  <span className="block font-display text-xl sm:mt-4">{step.title}</span>
                  <span className="mt-1 block text-paper/75">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <StoreVisit />
      <Faq items={SHARED_FAQ} />
    </>
  );
}
