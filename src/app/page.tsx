// Homepage in de opbouw van de december site: hero met beoordeling, de voordelen, alle categorieën, veel gekocht,
// nieuw binnen, zo bestel je, de winkel en de veelgestelde vragen. Grote tegels, geen slider.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/config/structure";
import { SITE } from "@/config/site";
import { familyViews } from "@/lib/catalog";
import { categoryImages } from "@/lib/catalog/category-image";
import { FamilyCard } from "@/components/shop/FamilyCard";
import { Faq, SHARED_FAQ, StoreVisit } from "@/components/shop/sections";
import { CUSTOMERS, StoreReviews } from "@/components/StoreReviews";
import { ArrowIcon, BankIcon, ChevronRightIcon, StoreIcon, TruckIcon } from "@/components/Icons";
import { Heading } from "@/components/Heading";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FEATURED = ["jersey-hoeslaken", "deluxe-percale-dekbedset", "washed-katoen-dekbedovertrek", "bamboekatoen-lakenset"];
const HERO_FAMILY = "deluxe-percale-dekbedset";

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
  const featured = FEATURED.map((s) => all.find((v) => v.family.slug === s)).filter((v) => v !== undefined);
  const fresh = all.filter((v) => v.inStock && !FEATURED.includes(v.family.slug) && v.swatches.some((s) => s.product.wooCategories.includes("nieuw"))).slice(0, 4);
  const heroProduct = all.find((v) => v.family.slug === HERO_FAMILY)?.lead ?? featured[0]?.lead;
  // Een sfeerfoto van een opgemaakt bed: bij de dekbedset de derde foto, anders de eerste die er is.
  const hero = heroProduct?.images[2] ?? heroProduct?.images[0];

  return (
    <>
      <section className="shell pt-4 lg:pt-8">
        <div className="grid overflow-hidden rounded-2xl bg-sand lg:grid-cols-[1.25fr_1fr]">
          <div className="flex flex-col justify-center px-5 py-9 sm:px-10 lg:px-14 lg:py-16">
            <div className="mb-4 flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <StoreReviews />
              <span>
                en <strong>{CUSTOMERS} tevreden</strong> klanten!
              </span>
            </div>
            <Heading as="h1" lines={["Slaap heerlijk,", "elke nacht."]} className="text-[2.75rem] leading-[1.05] sm:text-5xl xl:text-[4.25rem]" />
            <p className="mt-5 max-w-md text-lg text-muted xl:mt-6 xl:max-w-lg xl:text-xl">
              Koel katoen, lichte dekbedden en hoeslakens die blijven zitten. Bestel online en haal gratis op in Hermitage Mall, of laat het zaterdag bezorgen.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#categorieen" className="btn-cta inline-flex h-14 items-center gap-2 px-7 max-sm:w-full max-sm:justify-center">
                Bekijk het assortiment
                <ArrowIcon />
              </a>
              <a href="#winkel" className="btn-outline inline-flex h-14 items-center px-7 max-sm:w-full max-sm:justify-center">
                Bezoek de winkel
              </a>
            </div>
          </div>
          {hero && (
            <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[30rem]">
              <Image src={hero.src} alt={hero.alt || "Opgemaakt bed met beddengoed van SleepStore"} fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </div>
          )}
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

      <section aria-labelledby="populair" className="shell pt-14 lg:pt-20">
        <Heading as="h2" id="populair" className="text-3xl lg:text-4xl">Veel gekocht</Heading>
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
          {featured.map((v) => (
            <li key={v.family.slug}><FamilyCard view={v} /></li>
          ))}
        </ul>
      </section>

      {fresh.length > 0 && (
        <section aria-labelledby="nieuw" className="shell pt-14 lg:pt-20">
          <Heading as="h2" id="nieuw" className="text-3xl lg:text-4xl">Nieuw in de winkel</Heading>
          <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
            {fresh.map((v) => (
              <li key={v.family.slug}><FamilyCard view={v} /></li>
            ))}
          </ul>
        </section>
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
