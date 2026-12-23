// Extra's per product die niet uit WooCommerce komen: het blok "kijkje in het kussen" met punten op de foto, een eigen
// video in de galerij en de gegevens van een pre-order. Overgenomen van de december site. De sleutel is de slug van het
// WooCommerce product. Foto's en video's staan in public/ (eigen materiaal van de eigenaar).
// Tekst in deze file is zichtbaar op de site: geen liggend streepje gebruiken.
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

export interface Preorder {
  /** Verwachte levering, in een zin te gebruiken na "Verwacht". */
  expected: string;
  /**
   * Hoeveel procent van de eerste levering al gereserveerd is. Echte cijfers van de eigenaar, met de hand bijgehouden
   * (stand 23 december 2026): werk ze bij zodra ze veranderen en verzin niets. Zonder cijfer geen balk.
   */
  reservedPercent?: number;
}

export interface ProductExtras {
  hotspots?: HotspotConfig;
  video?: ProductVideo;
  preorder?: Preorder;
}

const EXPECTED = "eind december tot begin januari";

export const EXTRAS: Record<string, ProductExtras> = {
  "hotel-verenkussen": {
    hotspots: { image: { src: "/products/microgel-veren-kussen/8720105615184-9.webp", width: 1000, height: 1000, alt: "Hotel Verenkussen, zijaanzicht" }, set: hotspotSetSchema.parse(hotelVerenkussen), crop: { top: 30, bottom: 24 } },
  },
  "3d-sense-cotton-pillow": {
    hotspots: { image: { src: "/products/3d-sense-cotton/3d-sense-cotton-2.webp", width: 1500, height: 1500, alt: "Zijaanzicht van het 3D Sense Cotton hoofdkussen met de ventilatieband" }, set: hotspotSetSchema.parse(senseKussen), crop: { top: 30, bottom: 32 }, shadow: true },
    video: { src: "/videos/3d-sense-cotton.mp4", poster: { src: "/products/3d-sense-cotton/video-poster.webp", width: 1248, height: 1664, alt: "Vrouw slaapt met haar hoofd op het 3D Sense Cotton hoofdkussen" }, title: "Video over het 3D Sense Cotton hoofdkussen" },
    preorder: { expected: EXPECTED, reservedPercent: 78 },
  },
  "cryotex-cooling-pillow": {
    hotspots: { image: { src: "/products/cryotex-cooling/doorsnede.webp", width: 1905, height: 1257, alt: "Doorsnede van het CryoTex Memory Foam Pillow: buitenhoes, witte binnenhoes en blauwe memory foam snippers" }, set: hotspotSetSchema.parse(coolingKussen), tilt: { rotate: -6, scale: 0.84 }, oekoTex: true },
    video: { src: "/videos/cryotex-cooling-reviews.mp4", poster: { src: "/products/cryotex-cooling/video-poster.webp", width: 1072, height: 1920, alt: "Vrouw houdt het CryoTex Memory Foam Pillow tegen zich aan" }, title: "Klanten over het CryoTex© Memory Foam Pillow" },
    preorder: { expected: EXPECTED, reservedPercent: 88 },
  },
  "cryotex-orthiflex-pillow": {
    hotspots: { image: { src: "/products/cryotex-orthiflex/cryotex-orthiflex-3.webp", width: 1500, height: 1500, alt: "Zijaanzicht van het OrthiFlex hoofdkussen met de drie schuimlagen" }, set: hotspotSetSchema.parse(orthiflexKussen), crop: { top: 24, bottom: 19 } },
    video: { src: "/videos/cryotex-orthiflex.mp4", poster: { src: "/products/cryotex-orthiflex/video-poster.webp", width: 560, height: 752, alt: "Vrouw ligt op haar zij met haar hoofd op het OrthiFlex hoofdkussen" }, title: "Video over het CryoTex© OrthiFlex hoofdkussen" },
    preorder: { expected: EXPECTED, reservedPercent: 86 },
  },
  "deluxe-katoen-percale-dekbedset": {
    video: { src: "/videos/dekbed-percale.mp4", poster: { src: "/products/dekbed-beige/video-poster.webp", width: 480, height: 854, alt: "Deluxe Katoen Percale Dekbedset op een opgemaakt bed" }, title: "Video van de Deluxe Katoen Percale Dekbedset" },
  },
};
