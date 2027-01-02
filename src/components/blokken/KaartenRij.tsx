import type { Beeld } from "@/lib/view/types";
import { Heading } from "../Heading";
import { Slider } from "../ui/Slider";
import { NaamKaart, ShopTegel } from "./ProductblokKaart";

/** Gewone rij met een titel erboven: tegels met alleen een naam, zoals "Meer voor je slaapkamer". */
export function KaartenRij({ titel, tegels, shop }: { /** \n breekt alleen op de telefoon af. */ titel: string; tegels: { naam: string; href: string; beeld: Beeld }[]; shop: { tekst: string; href: string } }) {
  const naam = titel.replace("\n", " ");
  return (
    <section aria-label={naam} className="sectie overflow-x-clip">
      <div className="inhoud">
        <Heading className="letter-sectie whitespace-pre-line md:whitespace-normal">{titel}</Heading>
        <div className="rij-maat mt-6 md:mt-10">
          <Slider label={naam}>
            {tegels.map((t) => (
              <NaamKaart key={t.naam} {...t} />
            ))}
            <ShopTegel key="shop" tekst={shop.tekst} href={shop.href} />
          </Slider>
        </div>
      </div>
    </section>
  );
}
