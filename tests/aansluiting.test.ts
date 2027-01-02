// De naden tussen catalogus, schermen en Next: menu, productrijen, zoeken, foto adressen, doorverwijzingen, sitemap.
import { describe, expect, it, vi } from "vitest";
import { DOORVERWIJZINGEN, doorverwijzingen } from "@/config/doorverwijzingen";
import { fotoAdressen } from "@/config/fotoadressen";
import { WINKEL_FAMILIES } from "@/config/structure";
import { bouwWinkel, productpagina } from "@/lib/catalog/winkel";
import { MOMENTOPNAME, product } from "./hulp/producten";

vi.mock("server-only", () => ({}));
let ontwerp = true;
vi.mock("@/lib/catalog", () => ({ winkel: async () => bouwWinkel(MOMENTOPNAME, { ontwerp }) }));
const { menuVan } = await import("@/lib/view/menu");
const { productrijen } = await import("@/lib/view/producten");
const { zoekbron, zoekKaarten } = await import("@/lib/view/zoekbron");
const { zoek } = await import("@/lib/view/zoek");

const rijen = (w: ReturnType<typeof bouwWinkel>, id: string) => menuVan(w).find((p) => p.id === id)!.rijen.map((r) => r.naam);

describe("megamenu", () => {
  it("volgt Paper: namen, volgorde en korte regels", () => {
    const w = bouwWinkel(MOMENTOPNAME, { ontwerp: true });
    expect(menuVan(w).map((p) => p.naam)).toEqual(["Kussens", "Lakensets", "Dekbedden", "Meer beddengoed", "Gift vouchers"]);
    expect(rijen(w, "kussens")).toEqual(["OrthiFlex Pillow", "Hotel Verenkussen", "Memory Foam Pillow", "Shop hoofdkussens", "3D Sense Pillow", "Shop sierkussens"]);
    expect(rijen(w, "lakensets")).toEqual(["Desert Brown", "Cloud White", "Ocean Teal", "Shop lakensets"]);
    expect(rijen(w, "dekbedden")).toEqual(["Cooling Dekbed", "Deluxe Katoen Percale Dekbedset", "Bamboe Touch Dekbed", "Shop dekbedden"]);
    expect(rijen(w, "meer-beddengoed")).toEqual(["Hoeslakens", "Dekbedovertrekken", "Kussenslopen"]);
    expect(menuVan(w)[0].rijen[0]).toMatchObject({ regel: "Drie lagen die je zelf aanpast", href: "/product/cryotex-orthiflex-pillow" });
  });
  it("laat een uitverkocht product weg, en sierkussens op de echte winkel", () => {
    const w = bouwWinkel([product(23161, [[1, { Aantal: "1 kussen" }, 85, "outofstock"]]), product(23160, [[2, { Aantal: "1 kussen" }, 48]])]);
    expect(rijen(w, "kussens")).toEqual(["Hotel Verenkussen", "Shop hoofdkussens"]);
    expect(menuVan(w)[0].telefoon).toEqual([{ naam: "Hoofdkussens", href: "/hoofdkussens" }]);
  });
});

describe("productrijen", () => {
  it("sierkussens alleen als ontwerp, herkenbaar en nooit te bestellen; op de echte winkel leeg", async () => {
    const demo = await productrijen();
    expect(demo.sierkussens).toHaveLength(8);
    expect(demo.sierkussens.every((k) => k.status === "notConfigured" && !k.mandregel && !k.maten)).toBe(true);
    ontwerp = false;
    const echt = await productrijen();
    const bron = await zoekbron();
    ontwerp = true;
    expect(echt.sierkussens).toEqual([]);
    expect(JSON.stringify(bron)).not.toMatch(/sierkussen/i);
  });
  it("heeft de korte regels van Paper bij kussens en geen regel bij lakensets", async () => {
    const r = await productrijen();
    expect(r.hoofdkussens.map((k) => k.regel)).toEqual(["Drie lagen die je zelf aanpast", "Past zich aan je houding aan", "Katoen met ventilatieband", "Zachte buitenkant, stevige kern"]);
    expect(r.lakensets.map((k) => k.regel)).toEqual([undefined, undefined, undefined]);
  });
});

describe("zoeken heeft één set regels en één bron", () => {
  it("geeft tijdens het typen dezelfde producten als de pagina met resultaten", async () => {
    const bron = await zoekbron();
    for (const vraag of ["kussen", "hoeslaken paars", "Ocean Teal", "percale", "crème", "dekbed"]) {
      const typen = zoek(bron, vraag)!.producten.map((p) => p.naam);
      expect(typen.length, vraag).toBeGreaterThan(0);
      expect((await zoekKaarten(vraag)).map((k) => k.naam), vraag).toEqual(typen);
    }
    expect(zoek(bron, "ocean teal")!.producten.map((p) => p.naam)).toEqual(["Bamboekatoen lakenset Ocean Teal"]);
    expect(await zoekKaarten("x")).toEqual([]);
  });
});

describe("next.config", () => {
  it("laat foto's toe van het ingestelde winkeladres, alleen https", () => {
    expect(fotoAdressen()).toHaveLength(2);
    expect(fotoAdressen("http://winkel.test")).toHaveLength(2);
    expect(fotoAdressen("geen adres")).toHaveLength(2);
    expect(fotoAdressen(" https://winkel.example.test/wp/ ").at(-1)).toEqual({ protocol: "https", hostname: "winkel.example.test", port: "", pathname: "/wp/wp-content/uploads/**" });
  });
  it("heeft de doorverwijzingen aan, en geen enkele komt weer bij een oud adres uit", () => {
    expect(doorverwijzingen()).toBe(DOORVERWIJZINGEN);
    const past = (pad: string) => DOORVERWIJZINGEN.find((d) => new RegExp(`^${d.source.replace(/\/:\w+\*/g, "(/.*)?").replace(/:\w+/g, "[^/]+")}$`).test(pad));
    expect(past("/c/hoeslakens/jersey-hoeslakens")?.destination).toBe("/hoeslakens?soort=jersey");
    for (const d of DOORVERWIJZINGEN.filter((x) => !x.destination.includes(":"))) expect(past(d.destination.split(/[?#]/)[0]), d.source).toBeUndefined();
  });
  it("brengt elke oude productslug in één stap op de goede pagina met de goede kleur", () => {
    const w = bouwWinkel(MOMENTOPNAME, { ontwerp: false });
    for (const familie of WINKEL_FAMILIES) {
      for (const lid of familie.members) {
        const raak = productpagina(w, lid.slug);
        if (!raak) continue;
        const regel = DOORVERWIJZINGEN.find((d) => d.source === `/p/${lid.slug}`);
        const [pad, vraag] = (regel?.destination ?? `/product/${lid.slug}`).split("?");
        const kleur = new URLSearchParams(vraag).get("kleur") ?? undefined;
        const eind = productpagina(w, pad.split("/")[2], kleur);
        expect(eind?.soort, lid.slug).toBe("pagina");
        if (eind?.soort === "pagina" && (regel || familie.kleurpagina === "eigen") && familie.members.length > 1) expect(eind.kleur?.slug, lid.slug).toBe(lid.slug);
      }
    }
  });
});

it("robots: alles open op de echte winkel, behalve wat van de klant of van ons is", async () => {
  vi.stubEnv("DEMO_MODE", "false");
  vi.stubEnv("NEXT_PUBLIC_ALLOW_INDEXING", "true");
  vi.resetModules();
  const { default: robots } = await import("@/app/robots");
  expect(robots().rules).toEqual({ userAgent: "*", allow: "/", disallow: ["/account", "/bestelling", "/betalen", "/afrekenen", "/api", "/ontwikkel", "/zoeken"] });
  vi.unstubAllEnvs();
});
