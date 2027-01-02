// Teksten: volledig, zonder verboden woorden, en elk icoon en beeld bestaat.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CATEGORIETEKSTEN } from "@/content/categorieen";
import * as contact from "@/content/contact";
import { blokfoto, KUSSENKAARTEN, LAKENSET_KEUZEHULP, PRODUCTTEKSTEN, type Blokbeeld } from "@/content/producten";
import { PRODUCTVRAGEN } from "@/content/productvragen";
import { homepageVragen, vasteVragen, vragenBijCategorie, vragenBijProduct, vragenpagina } from "@/content/vragen";
import { PRIVACYBELEID } from "@/content/privacybeleid";
import { voorwaarden } from "@/content/voorwaarden";
import { SIERKUSSENS, WINKEL_FAMILIES } from "@/config/structure";
import { bouwWinkel, kaartVanSlug } from "@/lib/catalog/winkel";
import { PAGINAS, categorieSeo } from "@/lib/seo";
import { CATEGORIEEN } from "@/config/categorieen";
import { MOMENTOPNAME } from "./hulp/producten";

const demo = bouwWinkel(MOMENTOPNAME, { ontwerp: true });

/** Alle tekst uit een waarde. */
function teksten(x: unknown): string[] {
  if (typeof x === "string") return [x];
  if (Array.isArray(x)) return x.flatMap(teksten);
  if (x && typeof x === "object") return Object.values(x).flatMap(teksten);
  return [];
}
const alles = [
  ...teksten([CATEGORIETEKSTEN, PRODUCTTEKSTEN, PRODUCTVRAGEN, KUSSENKAARTEN, LAKENSET_KEUZEHULP, contact, PAGINAS]),
  ...teksten(CATEGORIEEN.map((c) => categorieSeo(c.slug))),
  ...teksten([homepageVragen(), vragenpagina(), voorwaarden()]),
  ...teksten(WINKEL_FAMILIES.map((f) => [f.title, f.tagline, f.highlights])),
  ...teksten(demo.map((p) => [p.specificaties, p.kleuren.map((k) => k.naam)])),
].filter((t) => !/^(\/|https?:|tel:|mailto:)/.test(t));

describe("verboden woorden", () => {
  it("noemt nooit een leverancier of een eigen merk", () => {
    expect(alles.length).toBeGreaterThan(500);
    expect(alles.filter((t) => /dreamhouse|prima\s?vera|eigen merk/i.test(t))).toEqual([]);
    // Ook niet in de bronbestanden zelf: de repo is openbaar.
    for (const map of ["src/content", "src/lib/seo", "src/config", "src/data"]) for (const f of readdirSync(map, { recursive: true }) as string[]) if (/\.(ts|json)$/.test(f)) expect(readFileSync(`${map}/${f}`, "utf8"), `${map}/${f}`).not.toMatch(/dreamhouse|prima\s?vera/i);
  });

  it("gebruikt geen gedachtestreepje en geen vanaf bij een prijs", () => {
    expect(alles.filter((t) => /[–—]|\s-\s/.test(t))).toEqual([]);
    expect(alles.filter((t) => /vanaf\s+(SRD|USD|\$|€)/i.test(t))).toEqual([]);
  });

  it("omschrijft Donszacht nergens als veren of dons, en geeft sierkussens geen wasadvies", () => {
    const over = [...teksten([PRODUCTTEKSTEN.sierkussen, CATEGORIETEKSTEN.sierkussens, PRODUCTVRAGEN.sierkussen]), SIERKUSSENS.tagline, ...SIERKUSSENS.highlights].flatMap((t) => t.split(/(?<=[.?!])\s/));
    // Goedgekeurde zinnen: juist de uitleg dat er geen veren in zitten.
    expect(over.filter((z) => /\bveren\b|\bdons\b/i.test(z) && !/(zonder|geen) veren|synthetisch/i.test(z))).toEqual([]);
    expect(over.filter((z) => /°C/.test(z))).toEqual([]);
  });
});

describe("teksten per product", () => {
  it("heeft drie punten (Memory Foam vier) met een bestaand icoon voor elk product in het ontwerp", () => {
    for (const p of demo.filter((x) => !["oplegmatrassen", "bad-en-beauty"].includes(x.categorie))) {
      const t = PRODUCTTEKSTEN[p.sleutel];
      expect(t, p.sleutel).toBeDefined();
      expect(t!.punten, p.sleutel).toHaveLength(p.sleutel === "cryotex-memory-foam-kussen" ? 4 : 3);
      expect(PRODUCTVRAGEN[p.sleutel]?.length, `vragen bij ${p.sleutel}`).toBeGreaterThan(0);
      for (const punt of t!.punten) {
        expect(existsSync(`node_modules/lucide-react/dist/esm/icons/${punt.icoon}.mjs`) || existsSync(`node_modules/lucide-react/dist/esm/icons/${punt.icoon}.js`), punt.icoon).toBe(true);
        // De vier van Memory Foam zijn letterlijk van de eigenaar en staan in de test hieronder.
        if (t!.punten.length === 3) expect(punt.tekst.length, punt.tekst).toBeLessThanOrEqual(42);
      }
    }
    const sleutels = WINKEL_FAMILIES.map((f) => f.slug);
    for (const s of [...Object.keys(PRODUCTTEKSTEN), ...Object.keys(PRODUCTVRAGEN), ...Object.keys(KUSSENKAARTEN)]) expect(sleutels).toContain(s);
  });

  it("heeft bij de hoofdkussens de punten en het label van de eigenaar", () => {
    const van = (sleutel: string) => [PRODUCTTEKSTEN[sleutel]!.populair, PRODUCTTEKSTEN[sleutel]!.punten.map((p) => `${p.icoon}: ${p.tekst}`)];
    expect(van("cryotex-memory-foam-kussen")).toEqual([2, ["move-vertical: Afstelbaar naar jouw eigen voorkeur", "person-standing: Zorgt voor goede ondersteuning van het lichaam", "heart: Vermindert jouw nekklachten", "wind: Verkoelend door CryoTex©"]]);
    expect(van("cryotex-orthiflex-kussen")).toEqual([2, ["person-standing: Orthopedisch, ontworpen met artsen", "layers: Drie losse lagen, zelf aan te passen", "wind: Verkoelende CryoTex© tijk"]]);
    expect(van("3d-sense-kussen")).toEqual([4, ["flower-2: 100% percale katoen", "wind: 3D Sense ventilatieband", "cloud: Antiallergisch en hypoallergeen"]]);
    expect(van("hotel-verenkussen")).toEqual([undefined, ["flower-2: Tijk van 100% percale katoen", "feather: Kern van ganzenveren", "layers: Medium tot stevige ondersteuning"]]);
    expect(Object.values(PRODUCTTEKSTEN).filter((t) => t?.populair)).toHaveLength(3);
  });

  it("vindt elk gekozen beeld terug, voor elke kleur", () => {
    for (const p of demo) {
      const t = PRODUCTTEKSTEN[p.sleutel];
      const beelden = [...(t?.verhaal ?? []), ...(t?.kenmerken?.blokken ?? [])].map((b) => b.beeld).filter((b): b is Blokbeeld => b !== null);
      for (const b of beelden) for (const kleur of p.kleuren.length ? p.kleuren.map((k) => k.naam) : [""]) {
        const foto = blokfoto(b, p, kleur);
        expect(foto, `${p.sleutel} ${kleur} ${JSON.stringify(b)}`).not.toBeNull();
        if (foto!.src.startsWith("/")) expect(existsSync(`public${foto!.src}`), foto!.src).toBe(true);
      }
      for (const b of t?.verhaal ?? []) if (b.clip) for (const s of [b.clip.src, b.clip.poster]) expect(existsSync(`public${s}`), s).toBe(true);
      for (const slug of t?.bekijkOok ?? []) expect(kaartVanSlug(demo, slug), slug).not.toBeNull();
    }
  });

  it("vult elke score van de kussens tot hooguit tien", () => {
    for (const k of Object.values(KUSSENKAARTEN)) {
      expect(k.scores.map((s) => s.naam)).toEqual(["Stevigheid", "Hoogte", "Verkoeling", "Ventilatie"]);
      for (const s of k.scores) expect(s.vanaf + s.instelbaar).toBeLessThanOrEqual(10);
    }
  });
});

describe("vragen", () => {
  it("zet de drie vaste vragen achter de eigen vragen, behalve bij de gift voucher", () => {
    const vast = vasteVragen().map((v) => v.vraag);
    expect(vast).toHaveLength(3);
    expect(vragenBijProduct("jersey-hoeslaken").slice(-3).map((v) => v.vraag)).toEqual(vast);
    expect(vragenBijProduct("onbekend").map((v) => v.vraag)).toEqual(vast);
    expect(vragenBijProduct("gift-voucher").some((v) => vast.includes(v.vraag))).toBe(false);
    expect(vragenBijProduct("gift-voucher").length).toBeGreaterThan(0);
    expect(vragenBijCategorie("lakensets").slice(-3).map((v) => v.vraag)).toEqual(vast);
  });

  it("neemt het bezorgbedrag en de koers van de winkel over", () => {
    const koers = { srdPerUsd: 40, eurPerUsd: 0.9 };
    expect(vasteVragen({ koers })[1].antwoord).toContain("SRD 400 ($10)");
    expect(vasteVragen({ koers, kostenUsdCents: 1200 })[1].antwoord).toContain("SRD 480 ($12)");
    expect(teksten(voorwaarden({ koers })).join(" ")).toContain("SRD 400 ($10)");
  });

  it("meldt precies twee vragen zonder antwoord op de homepage", () => {
    expect(homepageVragen().filter((v) => v.antwoord === null)).toHaveLength(2);
  });
});

describe("bezorgkosten in de teksten", () => {
  afterEach(() => vi.unstubAllEnvs());
  const tekst = (b?: Parameters<typeof voorwaarden>[0]) => teksten([vasteVragen(b), vragenpagina(b), voorwaarden(b), homepageVragen(b)]).join(" ");
  it("demo: het bedrag uit Paper", () => {
    expect(tekst()).toContain("Dat kost SRD 390 ($10).");
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(tekst()).toContain("Bezorgen kost SRD 390 ($10).");
  });
  it.each(["production", "preview"])("gekoppelde winkel (%s): het bedrag van de winkel, of geen bedrag", (plek) => {
    vi.stubEnv("DEMO_MODE", "false");
    vi.stubEnv("VERCEL_ENV", plek);
    expect(tekst()).not.toMatch(/SRD 390|\$10\b|null|undefined/);
    expect(tekst()).toContain("Je ziet de bezorgkosten bij het afrekenen");
    expect(tekst({ kostenUsdCents: 1200, koers: { srdPerUsd: 40, eurPerUsd: 0.9 } })).toContain("Bezorgen kost SRD 480 ($12).");
  });
});

describe("matrashoogte van de lakenset", () => {
  const overal = async () => {
    const [producten, categorieen, vragen, { specificatiesVan }] = await Promise.all([import("@/content/producten"), import("@/content/categorieen"), import("@/content/productvragen"), import("@/lib/view/koopproduct")]);
    const lakenset = demo.find((p) => p.sleutel === "bamboekatoen-lakenset")!;
    return teksten([producten.PRODUCTTEKSTEN, producten.LAKENSET_KEUZEHULP, categorieen.CATEGORIETEKSTEN, vragen.PRODUCTVRAGEN, specificatiesVan(lakenset)]).filter((t) => /matras|tot \d+ cm/i.test(t));
  };
  afterEach(() => {
    vi.doUnmock("@/content/specificaties");
    vi.resetModules();
  });
  it("staat op één plek: één regel wijzigen wijzigt elke tekst", async () => {
    vi.resetModules();
    expect((await overal()).filter((t) => t.includes("tot 40 cm") || t.includes("Tot 40 cm"))).toHaveLength(8);
    vi.resetModules();
    vi.doMock("@/content/specificaties", async (echt) => {
      const m = await echt<typeof import("@/content/specificaties")>();
      return { LAKENSET_MATRASHOOGTE: 30, EIGEN_SPECIFICATIES: JSON.parse(JSON.stringify(m.EIGEN_SPECIFICATIES).replace("Tot 40 cm", "Tot 30 cm")) };
    });
    const nu = (await overal()).join(" ");
    expect(nu).not.toMatch(/tot 40 cm/i);
    // Dan is een lakenset ook geen uitweg meer voor een hoger matras.
    expect(nu).not.toContain("Is je matras hoger");
  });
});

describe("maten in de antwoorden", () => {
  it.each(["bamboe-touch-dekbed", "hoteldekbed-percale"])("%s noemt precies de breedtes uit de winkel", (sleutel) => {
    const breedtes = new Set(demo.find((p) => p.sleutel === sleutel)!.varianten.map((v) => /^\d+/.exec(v.keuzes.Maat ?? "")![0]));
    const antwoord = PRODUCTVRAGEN[sleutel]!.find((v) => v.vraag === "Welke maten zijn er?")!.antwoord;
    expect(new Set(antwoord.split(" cm breed")[0].match(/\d+/g))).toEqual(breedtes);
  });
});

describe("links in juridische teksten", () => {
  it("staan echt in de tekst, en de pagina bestaat", () => {
    for (const a of [...voorwaarden(), ...PRIVACYBELEID]) {
      if (!a.link) continue;
      expect(a.alineas.some((t) => t.includes(a.link!.woord)), a.kop).toBe(true);
      if (a.link.href.startsWith("/")) expect(existsSync(`src/app/(winkel)${a.link.href}/page.tsx`), a.link.href).toBe(true);
    }
  });
});
