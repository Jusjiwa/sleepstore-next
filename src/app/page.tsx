// Homepage in de opbouw van Cloudpillo (Justin, 23 december 2026): grote sfeerfoto met tekst en twee banners, een strook
// met beoordelingen, de kussens, de lakensets per kleur, de collecties, de overige producten, de bedwijzer, zo bestel je,
// de winkel en de veelgestelde vragen. De rijen schuif je zelf opzij; niets draait automatisch.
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
import { PriceLine } from "@/components/shop/Price";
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
  const pillows = all.filter((v) => v.family.category === "hoofdkussens").sort((a, b) => sales(b) - sales(a));
  // Lakensets: elke kleur een eigen kaart met de foto van het opgemaakte bed, zodat je alle kleuren naast elkaar ziet.
  const sets = all.filter((v) => v.family.category === "lakensets").flatMap((v) => v.swatches.map((sw) => ({ view: v, ...sw })));
  const basics = all
    .filter((v) => v.inStock && !["hoofdkussens", "lakensets", "gift-vouchers"].includes(v.family.category))
    .sort((a, b) => sales(b) - sales(a))
    .slice(0, 8);
  // Sfeerfoto voor de hero: het opgemaakte bed van de lakenset (derde foto van het product in WooCommerce).
  const heroSet = all.find((v) => v.family.category === "lakensets");
  const heroProduct = heroSet?.swatches.find((s) => s.product.slug.includes("ocean-teal"))?.product ?? heroSet?.lead;
  const hero = heroProduct?.images[2] ?? heroProduct?.images[0];
  const pillowThumb = pillows[0]?.lead.images[0];
  const voucherThumb = images["gift-vouchers"];

  const banners = [
    { href: "/hoofdkussens", title: "Nieuwe kussens van Dutch Caribbean Bedding", text: "Verkoelend, ergonomisch of heerlijk zacht. Kies het kussen dat bij je past.", image: pillowThumb?.src },
    { href: "/gift-vouchers", title: "Geef een goede nachtrust cadeau", text: "Gift vouchers van $50, $100 en $150, in te leveren in de winkel.", image: voucherThumb?.src },
  ];

  return (
    <>
      <section className="shell pt-3 lg:pt-6">
        {/* Hero naar voorbeeld van Cloudpillo: één grote sfeerfoto met de tekst erover en twee kleine banners onderin. */}
        <div className="relative isolate overflow-hidden rounded-3xl bg-ink">
          {hero && <Image src={hero.src} alt="" fill priority sizes="(min-width: 1280px) 1240px, 100vw" className="-z-20 object-cover object-[28%_60%] lg:object-[70%_60%]" />}
          {/* Donkere waas achter de tekst: links op desktop, van onderen op een telefoon. */}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/85 via-ink/45 to-ink/10 lg:bg-gradient-to-r lg:from-ink/80 lg:via-ink/35 lg:to-transparent" />
          <div className="flex min-h-[30rem] flex-col justify-end px-5 pb-6 pt-40 text-paper sm:px-10 lg:min-h-[35rem] lg:justify-center lg:px-14 lg:pb-36 lg:pt-14">
            <p className="kicker mb-3 text-paper/85">Beddengoed voor de tropen</p>
            <Heading as="h1" lines={["Slaap heerlijk,", "elke nacht."]} className="text-[2.75rem] leading-[1.03] text-paper sm:text-6xl xl:text-[4.5rem]" />
            <p className="mt-4 max-w-md text-lg text-paper/90">Koel, zacht en ademend beddengoed. Bestel online en haal gratis op in Hermitage Mall.</p>
            <div className="mt-6">
              <a href="#kussens" className="btn-cta inline-flex h-14 items-center gap-2 px-7">
                Bekijk de collectie
                <ArrowIcon />
              </a>
            </div>
          </div>
          <ul className="grid gap-2.5 px-3 pb-3 sm:grid-cols-2 sm:gap-4 sm:px-10 sm:pb-8 lg:absolute lg:inset-x-14 lg:bottom-7 lg:px-0 lg:pb-0">
            {banners.map((b) => (
              <li key={b.href}>
                <Link href={b.href} className="group flex h-full items-center gap-3.5 rounded-2xl bg-paper p-2.5 pr-4 text-ink shadow-lg">
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-sand">
                    {b.image && <Image src={b.image} alt="" fill sizes="64px" className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block font-bold">{b.title}</span>
                    <span className="block text-[0.9375rem] text-muted max-sm:hidden">{b.text}</span>
                  </span>
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-action transition-transform duration-300 group-hover:translate-x-1">
                    <ChevronRightIcon className="h-5 w-5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Strook met beoordelingen en de drie zekerheden, direct onder de hero. */}
        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 px-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <StoreReviews />
            <span>
              en <strong>{CUSTOMERS} tevreden</strong> klanten
            </span>
          </div>
          <ul className="flex flex-wrap gap-x-7 gap-y-1.5 text-muted lg:ml-auto">
            {USPS.map(({ icon: Icon, title }) => (
              <li key={title} className="flex items-center gap-2">
                <Icon className="h-5 w-5 text-ink" />
                {title}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* De kussens van Dutch Caribbean Bedding: de belangrijkste rij, direct onder de hero. */}
      <Slider title="Onze kussens" id="kussens" kicker="Dutch Caribbean Bedding">
        {pillows.map((v, i) => (
          <FamilyCard key={v.family.slug} view={v} detail priority={i < 2} badge={i === 0 ? "Meest verkocht" : undefined} />
        ))}
      </Slider>

      {sets.length > 0 && (
        <Slider title="Complete lakensets in elke kleur" id="lakensets" kicker="Alles in één pakket" band itemClass="w-[72%] sm:w-[42%] lg:w-[calc((100%-2.5rem)/3)]">
          {sets.map(({ view, member, product }) => (
            <Link key={product.id} href={`/product/${product.slug}`} className="group block">
              <div className="card-zoom relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand-deep">
                {(product.images[1] ?? product.images[0]) && <Image src={(product.images[1] ?? product.images[0]).src} alt={product.name} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 42vw, 72vw" className="object-cover" />}
                {product.stockStatus === "outofstock" && <span className="absolute left-3 top-3 rounded-full bg-paper px-3 py-1 text-sm font-semibold">Tijdelijk uitverkocht</span>}
              </div>
              <div className="mt-3 grid gap-1.5">
                <Heading as="h3" className="font-display text-xl leading-snug">{view.family.title} {member.color}</Heading>
                <p className="text-muted">Vierdelige set van bamboe en katoen: ademend en zacht.</p>
                <PriceLine cents={product.priceCents} from={product.variations.length > 1} />
              </div>
            </Link>
          ))}
        </Slider>
      )}

      {/* Collecties: hoge fototegels met de naam erop, in een rij die je opzij schuift. */}
      <Slider title="Ontdek onze collecties" id="categorieen" kicker="Het assortiment" itemClass="w-[46%] sm:w-[30%] lg:w-[calc((100%-5rem)/5)]">
        {CATEGORIES.map((c) => (
          <Link key={c.slug} href={`/${c.slug}`} className="group block">
            <div className="card-zoom relative aspect-[3/4] overflow-hidden rounded-2xl bg-sand">
              {images[c.slug] && <Image src={images[c.slug]!.src} alt="" fill sizes="(min-width: 1024px) 20vw, (min-width: 640px) 30vw, 46vw" className="object-cover" />}
              {/* Naam op de foto, op een zachte donkere waas zodat hij op elke foto leesbaar is. */}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/75 to-transparent px-4 pb-4 pt-14 font-display text-xl leading-tight text-paper [overflow-wrap:anywhere] lg:text-2xl">{c.title}</span>
            </div>
          </Link>
        ))}
      </Slider>

      <Slider title="Hoeslakens, dekbedden en meer" id="populair" kicker="Meest gekocht">
        {basics.map((v) => (
          <FamilyCard key={v.family.slug} view={v} detail />
        ))}
      </Slider>

      {/* De bedwijzer: het bed in lagen, elke laag linkt naar een categorie. */}
      <section className="shell pt-14 lg:pt-20" aria-labelledby="bedwijzer-kop">
        <div className="rounded-3xl bg-sand px-5 py-8 sm:px-10 lg:grid lg:grid-cols-[0.75fr_1.25fr] lg:items-center lg:gap-6 lg:px-14 lg:py-10">
          <div>
            <p className="kicker mb-2">De bedwijzer</p>
            <Heading as="h2" id="bedwijzer-kop" className="text-3xl lg:text-[2.75rem]">Maak je bed compleet</Heading>
            <p className="mt-4 max-w-md text-lg text-muted">Welke laag zoek je? Tik op een laag van het bed en je ziet meteen wat erbij hoort.</p>
          </div>
          <div className="max-lg:mt-6">
            <Bedwijzer />
          </div>
        </div>
      </section>

      <section className="shell pt-14 lg:pt-20" aria-labelledby="bestellen">
        {/* Het ene donkere vlak op de pagina: het breekt het ritme van wit en zand en trekt het oog naar hoe bestellen werkt. */}
        <div className="reveal rounded-3xl bg-ink px-5 py-10 text-paper sm:px-10 lg:px-16 lg:py-14">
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
