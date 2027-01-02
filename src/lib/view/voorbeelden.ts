// Voorbeelddata voor de controlepagina's (/ontwikkel), alleen in de demo. Namen, teksten en prijzen komen uit Paper; de
// product ID's van de winkel. De echte pagina's halen dit uit de catalogus en gebruiken dit bestand niet.
import type { KoopProduct } from "@/components/product/Koopdeel";
import type { KaartjeProduct, VerhaalDeel } from "@/components/product/onder";
import type { Eigenschap } from "@/components/categorie/Vergelijkkaart";
import { sizeRows } from "@/lib/size-match";
import { productbeeld, TEGELS } from "./beelden";
import { LINKS } from "./links";
import { FILTERHEX, type FilterProduct } from "./filter";
import type { Variant } from "./koop";
import type { CartLine } from "@/lib/cart";
import type { Beeld, CardProduct, Foto, Kleur, Maatkeuze, VraagAntwoord } from "./types";
import { LAKENSET_MATRASHOOGTE } from "@/content/specificaties";

const winkel = (pad: string) => `https://sleepstore.sr/wp-content/uploads/${pad}`;
const plat = (src: string, breedte: number, hoogte: number): Beeld => ({ src, breedte, hoogte, alt: "" });

type Voorbeeld = Omit<KoopProduct, "varianten"> & { varianten: Omit<Variant, "regel">[] };
/** Zet er de mandregel bij die op de echte pagina uit de catalogus komt. */
const voorbeeld = (p: Voorbeeld): KoopProduct => ({
  ...p,
  varianten: p.varianten.map((v) => ({ ...v, regel: v.voorraad === "uitverkocht" ? null : { productId: v.productId ?? 0, variationId: v.variationId, qty: 1, name: p.naam, variant: p.groepen.map((g) => v.keuzes[g.naam]).join(", "), image: v.foto ?? p.foto, priceCents: v.cents, href: v.href } })),
});

const KUSSEN_LOS = plat(winkel("2025/11/cooling-pillow-front.jpg"), 1890, 2048);
const KUSSEN: Omit<Variant, "variationId" | "keuzes" | "cents" | "regel"> = { productId: 19021, voorraad: "op-voorraad", href: "/product/cryotex-cooling-pillow" };
export const MEMORY_FOAM: { product: KoopProduct; fotos: Foto[] } = {
  product: voorbeeld({
    naam: "Memory Foam Pillow",
    onderwerp: "het Memory Foam Pillow",
    ditProduct: "dit kussen",
    foto: productbeeld("cryotex-cooling-pillow").src,
    punten: [
      { icoon: "hoogte", tekst: "Afstelbaar naar jouw eigen voorkeur" },
      { icoon: "houding", tekst: "Zorgt voor goede ondersteuning van het lichaam" },
      { icoon: "hart", tekst: "Vermindert jouw nekklachten" },
      { icoon: "wind", tekst: "Verkoelend door CryoTex©" },
    ],
    groepen: [
      {
        naam: "Aantal",
        soort: "aantal",
        opties: [
          { naam: "1 kussen", aantal: 1, beeld: KUSSEN_LOS },
          { naam: "2 kussens", aantal: 2, populair: true, beeld: KUSSEN_LOS, korting: 1200 },
        ],
      },
    ],
    varianten: [
      { ...KUSSEN, variationId: 1, keuzes: { Aantal: "1 kussen" }, cents: 5800 },
      { ...KUSSEN, variationId: 2, keuzes: { Aantal: "2 kussens" }, cents: 10400 },
    ],
  }),
  fotos: [
    { src: productbeeld("cryotex-cooling-pillow").src, alt: "Memory Foam Pillow" },
    { src: "/products/cryotex-cooling/doorsnede.webp", alt: "Doorsnede van het Memory Foam Pillow", vrijstaand: true },
    { src: "/sfeer/cryotex-hand-op-stof.webp", alt: "Hand op de stof van het kussen" },
    { src: "/sfeer/cryotex-vulling.webp", alt: "De vulling van het kussen" },
  ],
};
export const MEMORY_FOAM_FILM = { src: "/videos/cryotex-cooling-reviews.mp4", poster: "/products/cryotex-cooling/video-poster.webp", titel: "Klanten over het Memory Foam Pillow" };

export const JERSEY_KLEUREN: Kleur[] = [
  { naam: "Wit", hex: "#F7F5F0" },
  { naam: "Paars", hex: "#573F61" },
  { naam: "Rood", hex: "#961713" },
  { naam: "Roze", hex: "#D07E87" },
  { naam: "Blauw", hex: "#49628B" },
  { naam: "Grijs", hex: "#939391" },
  { naam: "Groen", hex: "#1B402F" },
  { naam: "Pastel Blauw", hex: "#B2CCC3" },
  { naam: "Bruin", hex: "#52413C" },
];
const JERSEY_FOTO: Record<string, string> = {
  Wit: "2025/01/jersey-white-front.jpg",
  Paars: "2024/07/jersey-paars-front.jpg",
  Rood: "2024/07/jersey-rood-ront.jpg",
  Roze: "2024/07/jersey-roze-front.jpg",
  Blauw: "2024/07/jersey-blauw-front.jpg",
  Grijs: "2025/10/grijs-f.jpg",
  Groen: "2024/07/jersey-groen-front.jpg",
  "Pastel Blauw": "2024/07/jersey-pastel-blauw-front.jpg",
  Bruin: "2024/07/jersey-bruin-front.jpg",
};
const JERSEY_ID: Record<string, number> = { Wit: 7431, Paars: 4433, Rood: 4428, Roze: 4423, Blauw: 4418, Grijs: 18920, Groen: 4438, "Pastel Blauw": 10278, Bruin: 4443 };
const JERSEY_MATEN: [string, number][] = [
  ["80/100 × 200 cm", 1300],
  ["140 × 200 cm", 1900],
  ["160/180 × 200 cm", 2500],
  ["190/200 × 200/220 cm", 2900],
];
export const JERSEY: { product: KoopProduct; fotos: Foto[] } = {
  product: voorbeeld({
    naam: "Jersey hoeslaken",
    onderwerp: "het Jersey hoeslaken",
    foto: winkel(JERSEY_FOTO.Wit),
    punten: [
      { icoon: "bloem", tekst: "Zacht gebreid katoen" },
      { icoon: "rekt", tekst: "Rekt mee en blijft strak" },
      { icoon: "hart", tekst: "Strijken niet nodig" },
    ],
    groepen: [
      { naam: "Kleur", soort: "bolletjes", opties: JERSEY_KLEUREN },
      { naam: "Maat", soort: "lijst", eerstKiezen: true, opties: JERSEY_MATEN.map(([naam]) => ({ naam })), hulp: sizeRows("sheet", JERSEY_MATEN.map(([m]) => ({ value: m, main: m, note: "" }))) },
    ],
    // Paars is als voorbeeld in alle maten uitverkocht, en 140 × 200 in elke kleur.
    varianten: JERSEY_KLEUREN.flatMap((k, i) =>
      JERSEY_MATEN.map(([maat, cents], j) => ({
        productId: JERSEY_ID[k.naam],
        variationId: 100 * (i + 1) + j,
        keuzes: { Kleur: k.naam, Maat: maat },
        cents,
        voorraad: k.naam === "Paars" || maat.startsWith("140") ? "uitverkocht" : "op-voorraad",
        foto: winkel(JERSEY_FOTO[k.naam]),
        href: "/hoeslakens?soort=jersey",
      })),
    ),
  }),
  fotos: [JERSEY_FOTO.Wit, "2025/01/8717703801156_1600px.webp", "2025/01/8717703801156_6_1600px.webp", "2025/01/8717703801156_4_1600px.webp", "2025/01/8717703801156_3_1600px-e1758027452428.webp"].map((f, i) => ({ src: winkel(f), alt: "", ...(i === 0 && { breedte: 1000, hoogte: 1080 }) })),
};
export const JERSEY_VERHAAL: VerhaalDeel[] = [
  { kop: "Zacht jersey van katoen", tekst: "Jersey is gebreid katoen. Het voelt zacht en soepel en rekt licht mee met je matras.", beeld: plat(winkel("2025/01/8717703801156_6_1600px.webp"), 1600, 1200) },
  { kop: "Past om matrassen tot 30 cm hoog", tekst: "Het hoeslaken is er in meerdere maten. Twijfel je welke je nodig hebt? De maathulp helpt je kiezen.", beeld: plat(winkel("2025/01/8717703801156_4_1600px.webp"), 1600, 1200) },
  { kop: "Kies de kleur die bij je bed past", tekst: "Effen kleuren die je makkelijk combineert met je lakenset, dekbedovertrek en kussenslopen.", beeld: plat(winkel("2025/01/8717703801156_1600px.webp"), 1600, 1200) },
];
export const JERSEY_SPECIFICATIES = [
  { naam: "Materiaal", waarde: "100% katoen, jersey" },
  { naam: "Gewicht", waarde: "135 gram per m²" },
  { naam: "Elastiek", waarde: "Rondom" },
  { naam: "Matrashoogte", waarde: "Tot 30 cm" },
];
export const JERSEY_VRAGEN: VraagAntwoord[] = [
  { vraag: "Wat is jersey?", antwoord: "Jersey is gebreid katoen, dezelfde soort stof als een T shirt. Het voelt zacht en soepel en rekt mee. Dit hoeslaken is van 100% katoen." },
  { vraag: "Hoe wordt jersey gemaakt?", antwoord: "Een breimachine maakt van katoengaren allemaal kleine lussen die in elkaar haken. Bij een gewoon laken worden de draden geweven. Door de lussen rekt jersey mee en trekt het glad om je matras." },
  { vraag: "Welke maat kies ik?", antwoord: "De maat van je matras. Sommige maten passen op twee breedtes, zoals 160/180. Dat kan omdat jersey meerekt." },
  { vraag: "Past het om een hoog matras?", antwoord: "Ja, tot een matras van 30 cm hoog. Er zit elastiek rondom, zodat het strak blijft zitten." },
  { vraag: "Hoe was ik het hoeslaken?", antwoord: "Op maximaal 60 °C en zonder bleekmiddel. Het mag in de droger op een lage stand. Strijken is niet nodig." },
];

const SIERKLEUREN = ["Terracotta", "Groen", "Olijf", "Blauw", "Lichtgrijs", "Grijs Jacquard", "Blauw Jacquard", "Crème Jacquard"];
const sierbeeld = (kleur: string) => productbeeld(`sierkussen-${kleur.toLowerCase().replace("è", "e").replace(" ", "-")}`);
/** LET OP: staat nog niet in WooCommerce; productId 0. */
export const SIERKUSSEN: { product: KoopProduct; fotos: Foto[] } = {
  product: voorbeeld({
    naam: "Sierkussen Terracotta",
    onderwerp: "het sierkussen Terracotta",
    ditProduct: "dit kussen",
    foto: sierbeeld("Terracotta").src,
    punten: [
      { icoon: "kroon", tekst: "Luxe toevoeging aan je slaapkamer" },
      { icoon: "lagen", tekst: "Afneembare, hoogwaardige hoes" },
      { icoon: "wind", tekst: "Met holle vezel of Donszacht" },
    ],
    groepen: [
      { naam: "Kleur", soort: "fotos", opties: SIERKLEUREN.map((naam) => ({ naam, beeld: sierbeeld(naam) })) },
      { naam: "Vulling", soort: "vakken", opties: [{ naam: "Holle vezel" }, { naam: "Donszacht" }], uitleg: "Donszacht is een synthetische vulling die voelt als dons, zonder veren." },
    ],
    varianten: SIERKLEUREN.flatMap((kleur, i) =>
      ["Holle vezel", "Donszacht"].map((vulling, j) => ({ productId: 0, variationId: 10 * i + j, keuzes: { Kleur: kleur, Vulling: vulling }, cents: j ? 4200 : 3500, voorraad: "op-voorraad" as const, foto: sierbeeld(kleur).src, naam: `Sierkussen ${kleur}`, href: LINKS.sierkussens })),
    ),
  }),
  fotos: [{ src: sierbeeld("Terracotta").src, alt: "Sierkussen Terracotta", breedte: 1, hoogte: 1 }],
};

const PAKKET = (k: string) => plat(`/products/lakensets/lakenset-pakket-${k}.png`, 1000, 430);
export const LAKENSET: { product: KoopProduct; fotos: Foto[] } = {
  product: voorbeeld({
    naam: "Bamboekatoen lakenset Desert Brown",
    onderwerp: "de bamboekatoen lakenset",
    ditProduct: "deze set",
    foto: productbeeld("signature-4-delige-beddengoedset-desert-brown").src,
    punten: [
      { icoon: "bloem", tekst: "Zacht, licht en ademend" },
      { icoon: "pakket", tekst: "Hoeslaken, bovenlaken en 2 kussenslopen" },
      { icoon: "maat", tekst: `Past om matrassen tot ${LAKENSET_MATRASHOOGTE} cm hoog` },
    ],
    groepen: [
      {
        naam: "Kleur",
        soort: "fotos",
        naamOnder: true,
        opties: [
          { naam: "Desert Brown", beeld: PAKKET("desert-brown") },
          { naam: "Ocean Teal", beeld: PAKKET("ocean-teal") },
          { naam: "Cloud White", beeld: PAKKET("cloud-white") },
        ],
      },
      { naam: "Maat", soort: "lijst", opties: [{ naam: "160 × 200 cm" }, { naam: "180 × 200 cm" }, { naam: "200 × 200 cm" }] },
    ],
    varianten: [
      ["Desert Brown", 20559, productbeeld("signature-4-delige-beddengoedset-desert-brown").src] as const,
      ["Ocean Teal", 20518, productbeeld("signature-4-delige-beddengoedset-ocean-teal").src] as const,
      ["Cloud White", 19057, productbeeld("4-delige-beddengoedset-bamboe-katoen-cloud-white").src] as const,
    ].flatMap(([kleur, productId, foto]) =>
      ["160 × 200 cm", "180 × 200 cm", "200 × 200 cm"].map((maat, i) => ({ productId, variationId: productId * 10 + i, keuzes: { Kleur: kleur, Maat: maat }, cents: 8900 + 1000 * i, voorraad: kleur === "Cloud White" ? ("bijna-uitverkocht" as const) : ("op-voorraad" as const), foto, naam: `Bamboekatoen lakenset ${kleur}`, href: LINKS.lakensets })),
    ),
  }),
  fotos: [
    { src: productbeeld("signature-4-delige-beddengoedset-desert-brown").src, alt: "Bamboekatoen lakenset Desert Brown" },
    { src: "/products/lakensets/lakenset-desert-brown-bed.jpg", alt: "De lakenset op een bed" },
    { src: "/products/lakensets/lakenset-desert-brown-stof.jpg", alt: "De stof van dichtbij" },
  ],
};

export const GIFT: { product: KoopProduct; fotos: Foto[] } = {
  product: voorbeeld({
    naam: "Gift voucher",
    onderwerp: "een gift voucher",
    spaarpunten: false,
    foto: TEGELS.giftVouchers.src,
    punten: [
      { icoon: "cadeau", tekst: "Echte kaart om te geven" },
      { icoon: "biljet", tekst: "Kies $50, $100 of $150" },
      { icoon: "datum", tekst: "Geldig tot 1 januari 2028" },
    ],
    groepen: [{ naam: "Waarde", soort: "vakken", opties: ["$50", "$100", "$150"].map((naam) => ({ naam, alleenPrijs: true })) }],
    varianten: [5000, 10000, 15000].map((cents, i) => ({ productId: 23101, variationId: i + 1, keuzes: { Waarde: `$${cents / 100}` }, cents, voorraad: "op-voorraad" as const, href: LINKS.giftVouchers })),
  }),
  fotos: [{ src: TEGELS.giftVouchers.src, alt: "Gift vouchers", breedte: 1, hoogte: 1 }],
};

/** Een product zonder keuze dat helemaal uitverkocht is. */
export const UITVERKOCHT: { product: KoopProduct; fotos: Foto[] } = {
  product: voorbeeld({
    naam: "Hotel Verenkussen",
    onderwerp: "het Hotel Verenkussen",
    ditProduct: "dit kussen",
    foto: productbeeld("hotel-verenkussen").src,
    punten: [
      { icoon: "bloem", tekst: "Tijk van 100% percale katoen" },
      { icoon: "veer", tekst: "Kern van ganzenveren" },
      { icoon: "lagen", tekst: "Medium tot stevige ondersteuning" },
    ],
    groepen: [],
    varianten: [{ productId: 23160, variationId: 0, keuzes: {}, cents: 4800, voorraad: "uitverkocht", href: "/product/hotel-verenkussen" }],
  }),
  fotos: [{ src: productbeeld("hotel-verenkussen").src, alt: "Hotel Verenkussen" }],
};

export const KAARTJES: KaartjeProduct[] = [
  { naam: "Kussensloop Katoen", href: LINKS.kussenslopen, beeld: TEGELS.kussenslopen, srd: 741 },
  { naam: "Bamboekatoen lakenset Desert Brown", href: LINKS.lakensets, beeld: productbeeld("signature-4-delige-beddengoedset-desert-brown", "klein"), srd: 3861 },
  { naam: "Dekbedovertrek Washed", href: LINKS.dekbedovertrekken, beeld: TEGELS.dekbedovertrekken, srd: 1872 },
  { naam: "Memory Foam Pillow", href: "/product/cryotex-cooling-pillow", beeld: productbeeld("cryotex-cooling-pillow"), srd: 2262 },
];
export const COMBINEER: KaartjeProduct = { naam: "Combineer met percale katoen dekbedset", href: LINKS.dekbedden, beeld: productbeeld("deluxe-katoen-percale-dekbedset", "klein"), srd: 5031, regel: "5.031 · $129. 2 kussenslopen inbegrepen." };

const KAART: CardProduct = { slug: "jersey", naam: "Jersey hoeslaken", href: LINKS.hoeslakens, prijsUsdCents: 1300, prijsSrd: 507, beeld: plat(winkel(JERSEY_FOTO.Wit), 1000, 1080), voorraad: "op-voorraad", kleuren: JERSEY_KLEUREN, mandregel: null };
const FILTERKLEUREN: Kleur[] = Object.entries(FILTERHEX).map(([naam, hex]) => ({ naam, hex }));
const alle = (maten: string[], kleuren: string[]) => maten.flatMap((maat) => kleuren.map((kleur) => ({ maat, kleur })));
const MATEN = ["80/100 × 200 cm", "90 × 220 cm", "140 × 200 cm", "160 × 200 cm", "160/180 × 200 cm", "180 × 200 cm", "180 × 220 cm", "190/200 × 200/220 cm", "200 × 200 cm", "200 × 220 cm"];
const bolletjes = (...namen: string[]) => FILTERKLEUREN.filter((k) => namen.includes(k.naam));
export const HOESLAKENS: { producten: FilterProduct[]; maten: string[]; kleuren: Kleur[]; soorten: string[]; label: string } = {
  label: "Hoeslakens",
  maten: MATEN,
  kleuren: FILTERKLEUREN,
  soorten: ["Jersey", "Double jersey", "Percale", "Satijn", "Waterdicht"],
  producten: [
    { product: KAART, soort: "Jersey", nieuw: 1, combinaties: alle([MATEN[0], MATEN[2], MATEN[4], MATEN[7]], FILTERKLEUREN.map((k) => k.naam)) },
    { product: { ...KAART, slug: "double", naam: "Double Jersey hoeslaken", prijsSrd: 2067, beeld: plat(winkel(JERSEY_FOTO.Rood), 1000, 1080), voorraad: "bijna-uitverkocht", kleuren: bolletjes("Rood", "Groen") }, soort: "Double jersey", nieuw: 2, combinaties: alle([MATEN[4], MATEN[7]], ["Rood", "Groen"]) },
    { product: { ...KAART, slug: "percale", naam: "Percale hoeslaken", prijsSrd: 897, beeld: TEGELS.hoeslakens, kleuren: bolletjes("Wit", "Grijs", "Blauw") }, soort: "Percale", nieuw: 4, combinaties: alle([MATEN[1], MATEN[3], MATEN[6], MATEN[9]], ["Wit", "Grijs", "Blauw"]) },
    { product: { ...KAART, slug: "satijn", naam: "Katoen Satijn hoeslaken", prijsSrd: 1131, beeld: plat(winkel("2025/07/8720578053179-2048x1638.jpg"), 2048, 1638), voorraad: "bijna-uitverkocht", kleuren: bolletjes("Groen", "Roze", "Bruin") }, soort: "Satijn", nieuw: 3, combinaties: alle([MATEN[5], MATEN[8]], ["Groen", "Roze", "Bruin"]) },
    { product: { ...KAART, slug: "waterdicht", naam: "Waterdicht hoeslaken", prijsSrd: 1560, beeld: plat(winkel("2025/10/waterdichte_incontinentie_hoeslaken_1280px.webp"), 1280, 1280), kleuren: bolletjes("Wit") }, soort: "Waterdicht", nieuw: 5, combinaties: alle([MATEN[1], MATEN[5], MATEN[8]], ["Wit"]) },
  ],
};
const kussenkaart = (naam: string, prijsSrd: number, beeld: Beeld): CardProduct => ({ ...KAART, slug: naam, naam, prijsSrd, beeld, kleuren: [], href: LINKS.hoofdkussens });
export const VERGELIJK: { product: CardProduct; pluspunten: string[]; eigenschappen: Eigenschap[] }[] = [
  {
    product: kussenkaart("OrthiFlex Pillow", 3315, productbeeld("cryotex-orthiflex-pillow")),
    pluspunten: ["Drie losse lagen, zelf aan te passen", "Verkoelende hoes met CryoTex©"],
    eigenschappen: [
      { naam: "Stevigheid", tekst: "Heel stevig", vol: 8, licht: 1 },
      { naam: "Hoogte", tekst: "Zelf aan te passen", vol: 2, licht: 2 },
      { naam: "Verkoeling", tekst: "Erg koel", vol: 9 },
      { naam: "Ventilatie", tekst: "Gemiddeld", vol: 5 },
    ],
  },
  {
    product: kussenkaart("Memory Foam Pillow", 2262, productbeeld("cryotex-cooling-pillow")),
    pluspunten: ["Vulling weg te halen tot het goed voelt", "Verkoelende hoes met CryoTex©"],
    eigenschappen: [
      { naam: "Stevigheid", tekst: "Zelf aan te passen", leeg: 2, vol: 0, licht: 6 },
      { naam: "Hoogte", tekst: "Zelf aan te passen", leeg: 2, vol: 0, licht: 6 },
      { naam: "Verkoeling", tekst: "Erg koel", vol: 9 },
      { naam: "Ventilatie", tekst: "Luchtig", vol: 6 },
    ],
  },
  {
    product: { ...kussenkaart("3D Sense Pillow", 1872, productbeeld("3d-sense-cotton-pillow")), voorraad: "uitverkocht" },
    pluspunten: ["Tijk van 100% percale katoen", "Ventilatieband voor luchtcirculatie"],
    eigenschappen: [
      { naam: "Stevigheid", tekst: "Medium", vol: 6 },
      { naam: "Hoogte", tekst: "Halfhoog", vol: 5 },
      { naam: "Verkoeling", tekst: "Koel", vol: 7 },
      { naam: "Ventilatie", tekst: "Erg luchtig", vol: 9 },
    ],
  },
];
export const HOESLAKEN_STUKKEN = [
  { kop: "Hoeslakens kopen in Suriname", tekst: "Een goed hoeslaken merk je eigenlijk niet. Het blijft strak liggen, voelt prettig aan en laat lucht door. Omdat het hier het hele jaar warm is, hebben we vooral hoeslakens van katoen. Je kiest uit zacht gebreid jersey, glad percale en soepel satijn." },
  { kop: "Katoenen hoeslaken of complete set?", tekst: "Met een los hoeslaken vervang je alleen wat nodig is. Handig als je al mooie slopen of een overtrek hebt. Wil je alles in dezelfde kleur en stof, dan is een complete lakenset makkelijker. Je vindt beide online en in onze winkel in Hermitage Mall in Paramaribo." },
];
export const HOESLAKEN_FOTO = plat(winkel("2025/01/8717703801156_1600px.webp"), 1600, 1200);

const regel = (productId: number, variationId: number, name: string, variant: string, image: string, priceCents: number, href: string): CartLine => ({ productId, variationId, qty: 1, name, variant, image, priceCents, href });
const LAKENSET_MATEN: Maatkeuze[] = ["160 × 200, Queen", "180 × 200, King", "200 × 200, Super King"].map((naam, i) => ({
  naam,
  regel: regel(20518, 205180 + i, "Bamboekatoen lakenset Ocean Teal", naam, productbeeld("signature-4-delige-beddengoedset-ocean-teal").src, i === 2 ? 10900 : 9900, "/product/signature-4-delige-beddengoedset-ocean-teal"),
  uitverkocht: i === 0,
}));
export const MANDREGELS: CartLine[] = [
  regel(7431, 102, "Jersey hoeslaken", "Wit, 160/180 × 200 cm", winkel(JERSEY_FOTO.Wit), 2500, "/product/hoeslaken-jersey-wit"),
  regel(7431, 100, "Jersey hoeslaken", "Wit, 80/100 × 200 cm", winkel(JERSEY_FOTO.Wit), 1300, "/product/hoeslaken-jersey-wit"),
  regel(20518, 205181, "Bamboekatoen lakenset", "Ocean Teal, 180 × 200 cm", productbeeld("signature-4-delige-beddengoedset-ocean-teal").src, 9900, "/product/signature-4-delige-beddengoedset-ocean-teal"),
];
const aanrader = (naam: string, productId: number, cents: number, slug: string, beeld = productbeeld(slug)): CardProduct => ({ ...KAART, slug: naam, naam, href: `/product/${slug}`, prijsUsdCents: cents, prijsSrd: cents * 0.39, beeld, kleuren: [], mandregel: regel(productId, 0, naam, "", beeld.src, cents, `/product/${slug}`) });
export const AANRADERS: CardProduct[] = [aanrader("OrthiFlex Pillow", 23161, 8500, "cryotex-orthiflex-pillow"), aanrader("Memory Foam Pillow", 19021, 5800, "cryotex-cooling-pillow"), aanrader("3D Sense Pillow", 23162, 4800, "3d-sense-cotton-pillow")];
/** Kaart waarvan alleen de maat nog te kiezen is: het mandje opent "Kies je maat". */
export const KAART_MET_MATEN: CardProduct = { ...KAART, slug: "ocean-teal", naam: "Bamboekatoen lakenset Ocean Teal", regel: "Vierdelig", href: LINKS.lakensets, prijsUsdCents: 9900, prijsSrd: 3861, beeld: productbeeld("signature-4-delige-beddengoedset-ocean-teal"), kleuren: [], maten: LAKENSET_MATEN };
