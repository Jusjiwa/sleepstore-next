// Homepage: in één oogopslag wat we verkopen, waar de winkel is en hoe je bestelt. Grote categorietegels, geen slider.
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/config/structure";
import { SITE } from "@/config/site";
import { familyView, familyViews } from "@/lib/catalog";
import { categoryImages } from "@/lib/catalog/category-image";
import { FamilyCard } from "@/components/shop/FamilyCard";
import { StoreBlock } from "@/components/shop/StoreBlock";
import { ChevronRightIcon } from "@/components/Icons";
import { Heading } from "@/components/Heading";

const FEATURED = ["jersey-hoeslaken", "deluxe-percale-dekbedset", "washed-katoen-dekbedovertrek", "bamboekatoen-lakenset"];

export default async function Home() {
  const [images, jersey, all] = await Promise.all([categoryImages(), familyView("jersey-hoeslaken"), familyViews()]);
  const featured = FEATURED.map((s) => all.find((v) => v.family.slug === s)).filter((v) => v !== undefined);
  const hero = jersey?.lead.images[0] ?? featured[0]?.lead.images[0];

  return (
    <>
      <section className="shell grid items-center gap-8 pb-12 pt-6 lg:grid-cols-[1fr_1.1fr] lg:gap-14 lg:pb-20 lg:pt-12">
        <div className="order-2 lg:order-1">
          <Heading as="h1" className="font-display text-[2.5rem] leading-[1.05] sm:text-5xl lg:text-6xl">Beddengoed voor de tropen, in Paramaribo</Heading>
          <p className="mt-5 max-w-lg text-lg text-muted lg:text-xl">
            Koel katoen, lichte dekbedden en hoeslakens die blijven zitten. Bestel online en haal gratis op in Hermitage Mall, of laat het zaterdag bezorgen.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/hoeslakens" className="btn-cta inline-flex h-14 items-center px-8">Bekijk hoeslakens</Link>
            <Link href="/dekbedden" className="btn-outline inline-flex h-14 items-center px-8">Bekijk dekbedden</Link>
          </div>
        </div>
        {hero && (
          <div className="relative order-1 aspect-[4/3] overflow-hidden rounded-3xl bg-sand lg:order-2 lg:aspect-[5/4]">
            <Image src={hero.src} alt={hero.alt || "Opgemaakt bed met beddengoed van SleepStore"} fill priority sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
          </div>
        )}
      </section>

      <section aria-labelledby="categorieen" className="shell pb-14 lg:pb-20">
        <Heading as="h2" id="categorieen" className="font-display text-3xl lg:text-4xl">Waar ben je naar op zoek?</Heading>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link href={`/${c.slug}`} className="group block">
                <div className="card-zoom relative aspect-square overflow-hidden rounded-2xl bg-sand">
                  {images[c.slug] && <Image src={images[c.slug]!.src} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />}
                </div>
                <p className="mt-3 flex items-center justify-between gap-2 font-display text-lg leading-tight [overflow-wrap:anywhere] sm:text-2xl">
                  {c.title}
                  <ChevronRightIcon className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-1" />
                </p>
              </Link>
            </li>
          ))}
          <li>
            <a href={SITE.mapsUrl} className="group flex aspect-square flex-col justify-end rounded-2xl bg-ink p-5 text-paper">
              <span className="font-display text-xl sm:text-2xl">Onze winkel</span>
              <span className="mt-1 text-paper/75">Hermitage Mall, Unit 54</span>
            </a>
          </li>
        </ul>
      </section>

      <section aria-labelledby="populair" className="shell pb-6">
        <Heading as="h2" id="populair" className="font-display text-3xl lg:text-4xl">Veel gekocht</Heading>
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
          {featured.map((v) => (
            <li key={v.family.slug}><FamilyCard view={v} /></li>
          ))}
        </ul>
      </section>

      <section className="shell py-14 lg:py-20" aria-labelledby="bestellen">
        <Heading as="h2" id="bestellen" className="font-display text-3xl lg:text-4xl">Zo bestel je</Heading>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["Kies je product", "Kies kleur en maat en zet het in je winkelmand."],
            ["Vul je gegevens in", "Alleen je naam, telefoon en e-mail. Een account is niet nodig."],
            ["Betaal per bank", "Maak het bedrag over naar DSB. Daarna ligt je bestelling klaar of komt hij zaterdag."],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-2xl border border-line p-6">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-action font-bold">{i + 1}</span>
              <p className="mt-4 font-display text-xl">{t}</p>
              <p className="mt-1.5 text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <StoreBlock />
    </>
  );
}
