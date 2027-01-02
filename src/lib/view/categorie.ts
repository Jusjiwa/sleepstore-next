// Van de catalogus naar een categoriepagina: foto in de kop, gegevens voor de filters en voor de vergelijking van kussens.
import "server-only";
import { FILTERKLEUREN } from "@/config/categorieen";
import type { CategorieSlug } from "@/config/structure";
import type { Eigenschap } from "@/components/categorie/Vergelijkkaart";
import { KUSSENKAARTEN } from "@/content/producten";
import { bestandsnaam } from "@/lib/catalog/fotos";
import { kaartenIn, teBestellen, type WinkelKaart, type WinkelProduct } from "@/lib/catalog/winkel";
import { FILTERHEX, type FilterProduct } from "./filter";
import type { Beeld, CardProduct, Kleur } from "./types";

/** De kaart zoals Paper hem tekent: zonder korte regel. En alleen wat hij nodig heeft, want bij filters gaat hij naar de browser. */
const alsKaart = ({ slug, naam, href, prijsUsdCents, prijsSrd, beeld, voorraad, kleuren, mandregel, status, maten }: WinkelKaart): CardProduct => ({ slug, naam, href, prijsUsdCents, prijsSrd, beeld, voorraad, kleuren, mandregel, status, maten });

export const kaarten = (winkel: WinkelProduct[], categorie: CategorieSlug): CardProduct[] => kaartenIn(winkel, categorie).map(alsKaart);

/** Eigen beeld, of een foto uit de winkel op bestandsnaam. Wat hier niet staat moet de eigenaar nog aanleveren. */
const KOPFOTO: Partial<Record<CategorieSlug, (Beeld & { positie?: string }) | { product: string; foto: string; positie?: string; alt: string }>> = {
  hoofdkussens: { src: "/ontwerp/categorie-hoofdkussens.webp", breedte: 1600, hoogte: 900, positie: "50% 68%", alt: "Vrouw slaapt op haar zij op een hoofdkussen" },
  lakensets: { src: "/products/lakensets/lakenset-desert-brown-bed.jpg", breedte: 2400, hoogte: 2400, alt: "Bed opgemaakt met een bruine lakenset" },
  sierkussens: { src: "/ontwerp/categorie-sierkussens.webp", breedte: 1560, hoogte: 680, alt: "Vier sierkussens naast elkaar: terracotta, groen, olijf en blauw" },
  dekbedden: { src: "/ontwerp/categorie-dekbedden.webp", breedte: 1600, hoogte: 894, positie: "50% 60%", alt: "Dekbed op een opgemaakt bed" },
  hoeslakens: { product: "jersey-hoeslaken", foto: "8717703801156_1600px", positie: "50% 60%", alt: "Bed opgemaakt met een wit hoeslaken" },
};
/** Wat er in Paper als ontbrekende foto staat. */
export const KOPFOTO_NODIG: Partial<Record<CategorieSlug, string>> = {
  dekbedovertrekken: "Foto nog nodig: opgemaakt bed met een dekbedovertrek",
  kussenslopen: "Foto nog nodig: kussens met kussenslopen",
};

export function kopfoto(winkel: WinkelProduct[], categorie: CategorieSlug): (Beeld & { positie?: string }) | null {
  const k = KOPFOTO[categorie];
  if (!k || "src" in k) return k ?? null;
  const p = winkel.find((x) => x.sleutel === k.product);
  const foto = [...(p?.fotos ?? []), ...(p?.kleuren.flatMap((x) => x.fotos) ?? [])].find((f) => bestandsnaam(f.src) === k.foto);
  return foto ? { src: foto.src, breedte: foto.breedte, hoogte: foto.hoogte, alt: k.alt, positie: k.positie } : null;
}

const opMaat = (a: string, b: string) => a.localeCompare(b, "nl", { numeric: true });

/** Alles voor FilterRaster. Alleen maten en kleuren die nu te bestellen zijn, zodat een vinkje altijd iets oplevert. */
export function filters(winkel: WinkelProduct[], categorie: CategorieSlug): { producten: FilterProduct[]; maten: string[]; kleuren: Kleur[]; soorten: string[] } {
  const producten = kaartenIn(winkel, categorie).flatMap((kaart): FilterProduct[] => {
    const p = winkel.find((x) => x.sleutel === kaart.sleutel)!;
    const groep = (kleur: string) => p.kleuren.find((k) => k.naam === kleur)?.groep ?? "";
    return [
      {
        product: alsKaart(kaart),
        soort: p.filter ?? undefined,
        nieuw: Math.max(...p.varianten.map((v) => v.productId ?? 0)),
        combinaties: [...new Map(p.varianten.filter(teBestellen).map((v) => [`${v.keuzes.Maat}|${groep(v.kleur)}`, { maat: v.keuzes.Maat ?? "", kleur: groep(v.kleur) }])).values()],
      },
    ];
  });
  const te = (veld: "maat" | "kleur") => [...new Set(producten.flatMap((p) => p.combinaties.map((c) => c[veld])))].filter(Boolean);
  const kleuren = te("kleur");
  return {
    producten,
    maten: te("maat").sort(opMaat),
    kleuren: FILTERKLEUREN.filter((k) => kleuren.includes(k)).map((naam) => ({ naam, hex: FILTERHEX[naam] })),
    soorten: [...new Set(producten.flatMap((p) => p.soort ?? []))],
  };
}

/** De hoofdkussens naast elkaar: punten en streepjes uit Paper. null als er een kussen is zonder vergelijking. */
export function vergelijking(winkel: WinkelProduct[], categorie: CategorieSlug): { product: CardProduct; pluspunten: string[]; eigenschappen: Eigenschap[] }[] | null {
  if (categorie !== "hoofdkussens") return null;
  const rij = kaartenIn(winkel, categorie).map((kaart) => ({ kaart, tekst: KUSSENKAARTEN[kaart.sleutel] }));
  if (rij.some((r) => !r.tekst)) return null;
  return rij.map(({ kaart, tekst }) => ({
    product: alsKaart(kaart),
    pluspunten: tekst.punten,
    eigenschappen: tekst.scores.map((s) => ({ naam: s.naam, tekst: s.label, leeg: s.vast ? 0 : s.vanaf, vol: s.vast, licht: s.instelbaar })),
  }));
}
