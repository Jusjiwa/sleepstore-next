// Eigen foto's uit public/, per productslug. Waar een eigen kaartfoto is gaat die voor op de foto uit de winkel; de galerij
// op de productpagina blijft de foto's en volgorde van WooCommerce volgen. Nieuwe foto: bestand in public/ en hier een regel.

export interface EigenBeeld {
  src: string;
  breedte: number;
  hoogte: number;
  /** Eigen uitsnede voor een vierkante tegel (telefoon). */
  vierkant?: string;
}

export interface EigenBeelden {
  /** Foto op de kaart (tegel 292 bij 366, dubbele maat). */
  kaart?: EigenBeeld;
  /** Kleine vierkante foto voor menu en winkelmand. */
  klein?: EigenBeeld;
  /** Product los op een rustige achtergrond. */
  vrijstaand?: EigenBeeld;
  /** De verpakking. */
  pakket?: EigenBeeld;
  extra?: EigenBeeld[];
}

const P = "/ontwerp/producten";
const tegel = (naam: string): EigenBeeld => ({ src: `${P}/${naam}.webp`, breedte: 584, hoogte: 732 });
const klein = (naam: string, maat = 264): EigenBeeld => ({ src: `${P}/${naam}-klein.webp`, breedte: maat, hoogte: maat });
const lakenset = (kleur: string, pakket: number): EigenBeelden => ({
  kaart: { src: `${P}/lakenset-${kleur}.webp`, breedte: 876, hoogte: 1098, vierkant: `${P}/lakenset-${kleur}-vierkant.webp` },
  klein: klein(`lakenset-${kleur}`),
  vrijstaand: { src: `/products/lakensets/lakenset-${kleur}.png`, breedte: 1600, hoogte: 960 },
  pakket: { src: `/products/lakensets/lakenset-pakket-${kleur}.png`, breedte: pakket, hoogte: 1600 },
});
const bed = (deel: string): EigenBeeld => ({ src: `/products/lakensets/lakenset-desert-brown-${deel}.jpg`, breedte: 2400, hoogte: 2400 });

export const EIGEN_BEELDEN: Record<string, EigenBeelden> = {
  "signature-4-delige-beddengoedset-desert-brown": { ...lakenset("desert-brown", 1239), extra: [bed("bed"), bed("omslag"), bed("stof")] },
  "signature-4-delige-beddengoedset-ocean-teal": lakenset("ocean-teal", 1219),
  "4-delige-beddengoedset-bamboe-katoen-cloud-white": lakenset("cloud-white", 1287),
  "cryotex-orthiflex-pillow": { kaart: tegel("orthiflex") },
  "cryotex-cooling-pillow": { kaart: tegel("memory-foam") },
  "3d-sense-cotton-pillow": { kaart: tegel("3d-sense") },
  "hotel-verenkussen": { kaart: tegel("hotel-veren") },
  "cryotex-cooling-comforter": { kaart: tegel("cooling-dekbed"), vrijstaand: { src: "/products/cooling-dekbed/cooling-dekbed-vrijstaand.png", breedte: 1615, hoogte: 975 } },
  "deluxe-katoen-percale-dekbedset": { klein: klein("percale-dekbedset", 176) },
  "dekbed-bamboe-touch": { klein: klein("bamboe-touch", 176) },
  ...Object.fromEntries(
    ["terracotta", "groen", "olijf", "blauw", "lichtgrijs", "grijs-jacquard", "blauw-jacquard", "creme-jacquard"].map((kleur) => [`sierkussen-${kleur}`, { kaart: tegel(`sierkussen-${kleur}`) }]),
  ),
};

/**
 * Kleuren die in WooCommerce één product zijn, delen daar ook één rij foto's. Hier staat welke foto bij welke kleur hoort:
 * het begin van de bestandsnaam (het artikelnummer). Een foto die nergens bij hoort tonen we bij elke kleur.
 */
export const FOTOS_PER_KLEUR: Record<string, Record<string, string[]>> = {
  "deluxe-katoen-percale-dekbedset": { Beige: ["8720578174560", "8720578174591"], "Taupe Bruin": ["8720578234561", "8720578234592"] },
};

/** Kleur van het bolletje of de tegel als de kleur binnen één WooCommerce product gekozen wordt. */
export const KLEUR_HEX: Record<string, string> = { Beige: "#D9C7AE", "Taupe Bruin": "#8A7563" };
