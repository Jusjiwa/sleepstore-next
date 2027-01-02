// Extra's per product die niet uit WooCommerce komen: het blok "kijkje in het kussen" met punten op de foto, een eigen
// video in de galerij, en de foto's bij de kenmerken en de film. De sleutel is de slug van het WooCommerce product. Foto's
// en video's staan in public/ (eigen materiaal van de eigenaar).
// Tekst in deze file is zichtbaar op de site: geen liggend streepje gebruiken.
import type { Blokbeeld } from "@/content/producten";
import { hotspotSetSchema, type HotspotSet } from "@/lib/hotspots";
import hotelVerenkussen from "./hotspots/hotel-verenkussen.json";
import orthiflexKussen from "./hotspots/orthiflex-kussen.json";
import senseKussen from "./hotspots/3d-sense-kussen.json";
import coolingKussen from "./hotspots/cooling-kussen.json";

export interface LocalImage {
  src: string;
  width: number;
  height: number;
  alt: string;
}

export interface HotspotConfig {
  image: LocalImage;
  set: HotspotSet;
  /** Hoeveel procent van de foto boven en onder buiten beeld blijft, zodat het product groot in beeld staat. */
  crop?: { top: number; bottom: number };
  /** Kleine grondschaduw onder een recht staand product. */
  shadow?: boolean;
  /** Product iets kleiner en licht gekanteld tonen (graden, positief = met de klok mee). */
  tilt?: { rotate: number; scale: number };
  /** Het OEKO-TEX keurmerk onder de uitleg tonen (alleen bij een product dat het certificaat heeft). */
  oekoTex?: boolean;
}

export interface ProductVideo {
  /** Eigen, klein gecomprimeerd bestand in public/videos. Staand formaat. */
  src: string;
  poster: LocalImage;
  title: string;
}

export interface ProductExtras {
  hotspots?: HotspotConfig;
  video?: ProductVideo;
  /** Foto's bij de kenmerken, in de volgorde van content/producten.ts. */
  kenmerken?: Blokbeeld[];
  /** Beeld van het filmblok zolang de film niet speelt. */
  filmposter?: string;
  /** Vrijstaande foto per kleur op de fototegels: bestandsnaam uit de winkel, of een eigen bestand (208 × 140) dat met / begint. Zonder regel de eerste foto van die kleur. */
  tegels?: Record<string, string>;
}

const Z = "/products/op-zand";
/** Dezelfde foto als in de winkel, maar op Cloud Dancer in plaats van wit of grijs (Paper). Op bestandsnaam; elk 1516 × 1516. */
export const OP_ZAND: Record<string, string> = {
  "3d-sense-cotton-1": `${Z}/3d-sense.webp`,
  "8720105615184": `${Z}/hotel-verenkussen.webp`,
  "CryoTex%E2%84%A2-Cooling-Blanket-1": `${Z}/cooling-dekbed.webp`,
  "cryotex-orthiflex-1": `${Z}/orthiflex.webp`,
  "cooling-pillow-front": `${Z}/memory-foam.webp`,
  "cryotex-orthiflex-4": `${Z}/orthiflex-open.webp`,
  "CryoTex%E2%84%A2-Aanpasbaar-Hoofdkussen-Memory-Foam": `${Z}/memory-foam-lagen.webp`,
};

const eigen = (src: string, breedte: number, hoogte: number, alt: string): Blokbeeld => ({ src, breedte, hoogte, alt });
const setfoto = (naam: string, alt: string): Blokbeeld => ({ winkel: `beddengoedset-bamboe-katoen-satijn-4delig-${naam}`, alt });
const LAKEN = "/products/lakensets/lakenset";
const LAKEN_FILM = "/products/lakensets/film-poster.webp";
const STOF = "De stof van het laken van dichtbij";
const OMSLAG = "De omgeslagen rand van het bovenlaken";
const HOEKBAND = "Elastische band in de hoek van het hoeslaken";
const HOOGTE = "Het hoeslaken strak om een hoog matras";

export const EXTRAS: Record<string, ProductExtras> = {
  "hotel-verenkussen": {
    hotspots: { image: { src: "/products/microgel-veren-kussen/8720105615184-9.webp", width: 1000, height: 1000, alt: "Hotel Verenkussen, zijaanzicht" }, set: hotspotSetSchema.parse(hotelVerenkussen), crop: { top: 30, bottom: 24 } },
  },
  "3d-sense-cotton-pillow": {
    hotspots: { oekoTex: true, image: { src: "/products/3d-sense-cotton/3d-sense-cotton-2.webp", width: 1500, height: 1500, alt: "Zijaanzicht van het 3D Sense Cotton hoofdkussen met de ventilatieband" }, set: hotspotSetSchema.parse(senseKussen), crop: { top: 30, bottom: 32 }, shadow: true },
    video: { src: "/videos/3d-sense-cotton.mp4", poster: { src: "/products/3d-sense-cotton/video-poster.webp", width: 1248, height: 1664, alt: "Vrouw slaapt met haar hoofd op het 3D Sense Cotton hoofdkussen" }, title: "Video over het 3D Sense Cotton hoofdkussen" },
  },
  "cryotex-cooling-pillow": {
    filmposter: "/sfeer/cryotex-hand-op-stof.webp",
    hotspots: { image: { src: "/products/cryotex-cooling/doorsnede.webp", width: 1905, height: 1257, alt: "Doorsnede van het CryoTex Memory Foam Pillow: buitenhoes, witte binnenhoes en blauwe memory foam snippers" }, set: hotspotSetSchema.parse(coolingKussen), tilt: { rotate: -6, scale: 0.84 }, oekoTex: true },
    video: { src: "/videos/cryotex-cooling-reviews.mp4", poster: { src: "/products/cryotex-cooling/video-poster.webp", width: 1072, height: 1920, alt: "Vrouw houdt het CryoTex Memory Foam Pillow tegen zich aan" }, title: "Klanten over het CryoTex© Memory Foam Pillow" },
  },
  "cryotex-orthiflex-pillow": {
    hotspots: { oekoTex: true, image: { src: "/products/cryotex-orthiflex/cryotex-orthiflex-3.webp", width: 1500, height: 1500, alt: "Zijaanzicht van het OrthiFlex hoofdkussen met de drie schuimlagen" }, set: hotspotSetSchema.parse(orthiflexKussen), crop: { top: 24, bottom: 19 } },
    video: { src: "/videos/cryotex-orthiflex.mp4", poster: { src: "/products/cryotex-orthiflex/video-poster.webp", width: 560, height: 752, alt: "Vrouw ligt op haar zij met haar hoofd op het OrthiFlex hoofdkussen" }, title: "Video over het CryoTex© OrthiFlex hoofdkussen" },
  },
  "deluxe-katoen-percale-dekbedset": {
    tegels: { Beige: "8720578174560-5", "Taupe Bruin": "/products/dekbed-beige/tegel-taupe-bruin.webp" },
    video: { src: "/videos/dekbed-percale.mp4", poster: { src: "/products/dekbed-beige/video-poster.webp", width: 480, height: 854, alt: "Deluxe Katoen Percale Dekbedset op een opgemaakt bed" }, title: "Video van de Deluxe Katoen Percale Dekbedset" },
  },
  "cryotex-cooling-comforter": {
    filmposter: "/products/cooling-dekbed/film-poster.webp",
    kenmerken: [
      { winkel: "CryoTex%E2%84%A2-Cooling-Blanket-6", alt: "De gladde buitenlaag van het Cooling Dekbed" },
      eigen("/products/cooling-dekbed/vulling.webp", 953, 425, "De lichte vulling van dichtbij"),
      eigen("/products/cooling-dekbed/afwerking.webp", 1280, 960, "Golvende rand met een donkere bies"),
    ],
  },
  // De hoekband is alleen in Ocean Teal en Cloud White gefotografeerd; van Cloud White zijn er geen foto's van stof en omslag.
  "signature-4-delige-beddengoedset-desert-brown": {
    filmposter: LAKEN_FILM,
    kenmerken: [eigen(`${LAKEN}-desert-brown-stof.jpg`, 2400, 2400, STOF), eigen(`${LAKEN}-desert-brown-omslag.jpg`, 2400, 2400, OMSLAG), setfoto("teal-11-scaled-e1767983975972", HOEKBAND), setfoto("bruin-08", HOOGTE)],
  },
  "signature-4-delige-beddengoedset-ocean-teal": {
    filmposter: LAKEN_FILM,
    kenmerken: [eigen(`${LAKEN}-ocean-teal-stof.webp`, 796, 996, STOF), eigen(`${LAKEN}-ocean-teal-omslag.webp`, 796, 996, OMSLAG), setfoto("teal-11-scaled-e1767983975972", HOEKBAND), setfoto("teal-08", HOOGTE)],
  },
  "4-delige-beddengoedset-bamboe-katoen-cloud-white": {
    filmposter: LAKEN_FILM,
    kenmerken: [eigen(`${LAKEN}-desert-brown-stof.jpg`, 2400, 2400, STOF), eigen(`${LAKEN}-desert-brown-omslag.jpg`, 2400, 2400, OMSLAG), setfoto("wit-15", HOEKBAND), setfoto("wit-08", HOOGTE)],
  },
  "draagbare-vernevelaar-kids": { tegels: { Blauw: "Vernevelaar-kids-4", Wit: "Vernevelaar-kids-1", Bruin: "Vernevelaar-kids-3" } },
};
