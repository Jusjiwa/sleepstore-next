// Ontwerpbeelden in public/ontwerp. De productfoto's komen uit Paper (tegel 292 bij 366, dubbele maat).
import type { Beeld } from "./types";

const tegel = (naam: string): Beeld => ({ src: `/ontwerp/producten/${naam}.webp`, breedte: 584, hoogte: 732, alt: "" });
const lakenset = (kleur: string): Beeld => ({ ...tegel(`lakenset-${kleur}`), breedte: 876, hoogte: 1098, vierkant: `/ontwerp/producten/lakenset-${kleur}-vierkant.webp` });
const klein = (naam: string, maat = 264): Beeld => ({ src: `/ontwerp/producten/${naam}-klein.webp`, breedte: maat, hoogte: maat, alt: "" });

export const TEGELS = {
  orthiflex: tegel("orthiflex"),
  memoryFoam: tegel("memory-foam"),
  senseKussen: tegel("3d-sense"),
  hotelVeren: tegel("hotel-veren"),
  coolingDekbed: tegel("cooling-dekbed"),
  hoeslakens: tegel("hoeslakens"),
  dekbedovertrekken: tegel("dekbedovertrekken"),
  kussenslopen: tegel("kussenslopen"),
  giftVouchers: tegel("gift-vouchers"),
  desertBrown: lakenset("desert-brown"),
  oceanTeal: lakenset("ocean-teal"),
  cloudWhite: lakenset("cloud-white"),
} satisfies Record<string, Beeld>;

/** Kleine vierkante beelden voor het megamenu (88 breed). */
export const KLEINE_TEGELS = {
  desertBrown: klein("lakenset-desert-brown"),
  oceanTeal: klein("lakenset-ocean-teal"),
  cloudWhite: klein("lakenset-cloud-white"),
  percaleDekbedset: klein("percale-dekbedset", 176),
  bamboeTouch: klein("bamboe-touch", 176),
} satisfies Record<string, Beeld>;

export const sierkussenTegel = (kleur: string) => tegel(`sierkussen-${kleur}`);
