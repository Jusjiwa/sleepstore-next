// Vaste inhoud van de homepage, woordelijk uit Paper (NU GELDIG, Homepage, desktop en telefoon).
import { productbeeld, TEGELS } from "./beelden";
import { LINKS } from "./links";

/** De hero als het kussen er is. Of dat zo is zegt lib/server/hero.ts; de homepage kiest met heroVoor. */
export const HERO = {
  titel: "Onze favoriet\nis terug",
  tekst: "Het Memory Foam kussen ligt weer klaar. Bestel online en haal gratis op in de Hermitage Mall.",
  tekstTelefoon: "Het Memory Foam\nkussen ligt weer klaar.",
  knop: { tekst: "Bekijk kussen", href: "/product/cryotex-cooling-pillow" },
  foto: {
    desktop: { src: "/ontwerp/hero.webp", breedte: 1905, hoogte: 1125, alt: "" },
    telefoon: { src: "/ontwerp/hero-telefoon.webp", breedte: 805, hoogte: 1125, alt: "Vrouw met een Memory Foam Pillow in haar armen" },
  },
  banners: [
    { naam: "Dutch Caribbean kussens", regel: "Koel, zacht of stevig. Kies jouw kussen.", href: LINKS.hoofdkussens, beeld: { src: "/ontwerp/banner-kussen.webp", breedte: 420, hoogte: 294, alt: "" } },
    { naam: "Bamboekatoen lakensets", regel: "Ademend, zacht en 100% natuurlijk.", href: LINKS.lakensets, beeld: { src: "/ontwerp/banner-lakenset.webp", breedte: 420, hoogte: 214, alt: "" } },
  ],
};

/** Zolang het kussen niet op voorraad is, of als we dat niet weten (besluit van de eigenaar, 2 januari 2027). */
const HERO_NEUTRAAL = {
  // Afgebroken, anders loopt hij op een tablet op één regel door haar gezicht.
  titel: "Memory\nFoam Pillow",
  tekst: "Afstelbaar naar jouw eigen voorkeur. Verkoelend door CryoTex©.",
  tekstTelefoon: "Afstelbaar naar jouw eigen voorkeur. Verkoelend door CryoTex©.",
};
export const heroVoor = (opVoorraad: boolean): typeof HERO => (opVoorraad ? HERO : { ...HERO, ...HERO_NEUTRAAL });

export const SIERKUSSENS_BLOK = {
  titel: "Sierkussens",
  tekst: "Geef je slaapkamer meteen kleur. Luxe sierkussens van Dutch Caribbean Bedding, in warme effen tinten of met een zachte glans.",
  beeld: { src: "/ontwerp/sierkussens-vlak.webp", breedte: 1408, hoogte: 704, alt: "Acht sierkussens in verschillende kleuren" },
};

export const LAKENSETS_BLOK = {
  titel: "Bamboekatoen\nlakensets",
  tekst: "Ademend, zacht en 100% natuurlijk.",
  beeld: { src: "/ontwerp/lakensets-vlak.webp", breedte: 1408, hoogte: 704, alt: "Bed opgemaakt met de lakenset Desert Brown" },
};

export const SLAAPKAMER_TEGELS = [
  { naam: "Cooling Dekbed", href: "/product/cryotex-cooling-comforter", beeld: productbeeld("cryotex-cooling-comforter") },
  { naam: "Hoeslakens", href: LINKS.hoeslakens, beeld: TEGELS.hoeslakens },
  { naam: "Dekbedovertrekken", href: LINKS.dekbedovertrekken, beeld: TEGELS.dekbedovertrekken },
  { naam: "Kussenslopen", href: LINKS.kussenslopen, beeld: TEGELS.kussenslopen },
  { naam: "Gift vouchers", href: LINKS.giftVouchers, beeld: TEGELS.giftVouchers },
];

/** Alleen een https adres telt; een tikfout in de instelling geeft geen kapotte speler maar geen knop. */
const film = process.env.NEXT_PUBLIC_MERKFILM_URL ?? "";
export const PARTNER = {
  titel: "Wij zijn officieel\npartner van Dutch\nCaribbean Bedding",
  tekst: "Samen met Dutch Caribbean Bedding zetten wij ons als eersten in het Caribisch gebied in voor een betere nachtrust, met innovatief beddengoed, speciaal ontwikkeld voor warme klimaten.",
  film: { adres: film.startsWith("https://") ? film : null, poster: "/brand/dcb-brandstory-poster.jpg", duur: "1:48" },
};
