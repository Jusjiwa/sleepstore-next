import type { IcoonNaam, ProductPunt } from "@/lib/view/types";
import { AdjustIcon, AirIcon, BiljetIcon, CottonIcon, ClockIcon, DatumIcon, DruppelsIcon, FeatherIcon, GiftIcon, GlansIcon, HartIcon, KroonIcon, LayersIcon, MaatIcon, PakketIcon, RektIcon, SneeuwIcon, SupportIcon, WolkIcon } from "../Icons";

const ICONEN = {
  houding: SupportIcon,
  lagen: LayersIcon,
  wind: AirIcon,
  hoogte: AdjustIcon,
  wolk: WolkIcon,
  bloem: CottonIcon,
  veer: FeatherIcon,
  sneeuw: SneeuwIcon,
  hart: HartIcon,
  pakket: PakketIcon,
  maat: MaatIcon,
  rekt: RektIcon,
  kroon: KroonIcon,
  cadeau: GiftIcon,
  biljet: BiljetIcon,
  datum: DatumIcon,
  druppels: DruppelsIcon,
  glans: GlansIcon,
  tijd: ClockIcon,
} satisfies Record<IcoonNaam, typeof GiftIcon>;

/** De punten onder de voorraadregel, elk met een eigen icoon en nooit een vinkje. Loopt een punt door, dan staat het icoon bij de eerste regel. */
export function ProductPunten({ punten }: { punten: ProductPunt[] }) {
  return (
    <ul className="grid gap-2">
      {punten.map(({ icoon, tekst }) => {
        const Icoon = ICONEN[icoon];
        return (
          <li key={tekst} className="flex items-start gap-2 text-knop leading-5">
            <Icoon className="size-5" />
            {tekst}
          </li>
        );
      })}
    </ul>
  );
}
