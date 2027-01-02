// Tegels uit public/ontwerp. De foto's van producten staan in @/config/beelden; hier alleen de tegels van een categorie.
import { EIGEN_BEELDEN } from "@/config/beelden";
import type { Beeld } from "./types";

const tegel = (naam: string): Beeld => ({ src: `/ontwerp/producten/${naam}.webp`, breedte: 584, hoogte: 732, alt: "" });

export const TEGELS = {
  hoeslakens: tegel("hoeslakens"),
  dekbedovertrekken: tegel("dekbedovertrekken"),
  kussenslopen: tegel("kussenslopen"),
  giftVouchers: tegel("gift-vouchers"),
} satisfies Record<string, Beeld>;

/** Eigen foto van een product, op productslug: de tegel van de kaart, of de kleine vierkante foto als die er is. */
export function productbeeld(slug: string, maat: "kaart" | "klein" = "kaart"): Beeld {
  const eigen = EIGEN_BEELDEN[slug];
  const beeld = (maat === "klein" && eigen?.klein) || eigen?.kaart || eigen?.klein;
  if (!beeld) throw new Error(`Geen eigen beeld voor ${slug}`);
  return { ...beeld, alt: "" };
}
