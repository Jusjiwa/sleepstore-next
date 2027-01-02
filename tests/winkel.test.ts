// De eigen catalogus: namen, bundeling, prijzen, voorraad en adressen.
import { describe, expect, it } from "vitest";
import snapshot from "@/data/catalog-snapshot.json";
import fotoMaten from "@/data/foto-maten.json";
import type { Product } from "@/lib/catalog/types";
import { existsSync } from "node:fs";
import { CATEGORIEEN, MENUGROEPEN } from "@/config/categorieen";
import { DOORVERWIJZINGEN } from "@/config/doorverwijzingen";
import { EIGEN_BEELDEN, FOTOS_PER_KLEUR } from "@/config/beelden";
import { SIERKUSSENS, WINKEL_FAMILIES } from "@/config/structure";
import { bestandsnaam, gezieneFotos, metWinkelfotos, nieuweFotos, OVERSLAAN, opWinkeladres } from "@/lib/catalog/fotos";
import {
  bouwWinkel,
  kaart,
  kaartenIn,
  kaartenVan,
  kaartVanSlug,
  laagstePrijs,
  mandregel,
  naarMandregel,
  paginaSlugs,
  productpagina,
  staffel,
  standaardVariant,
  variantHref,
  variantUitAdres,
  voorraadVanProduct,
  type WinkelProduct,
} from "@/lib/catalog/winkel";
import { mapProduct } from "@/lib/catalog/woo-map";
import type { CardProduct, VraagAntwoord } from "@/lib/view/types";
import { homepageVragen } from "@/content/vragen";
import { MOMENTOPNAME, product } from "./hulp/producten";

const echt = bouwWinkel(MOMENTOPNAME);
const demo = bouwWinkel(MOMENTOPNAME, { ontwerp: true });
const pak = (w: WinkelProduct[], sleutel: string) => w.find((p) => p.sleutel === sleutel)!;
const uit = (...p: Parameters<typeof product>[]) => bouwWinkel(p.map((x) => product(...x)));

describe("namen en indeling", () => {
  it("toont elke familie met de volledige weergavenaam", () => {
    expect(demo.map((p) => p.naam)).toEqual([
      "Bamboekatoen lakenset",
      "Cooling Dekbed",
      "Deluxe Katoen Percale Dekbedset",
      "Bamboe Touch Dekbed",
      "Hoteldekbed Percale Katoen",
      "Dekbedovertrek Washed",
      "Dekbedovertrek Stone Washed Taupe",
      "Dekbedovertrek Hotel Brata Percale",
      "Dekbedovertrek Isabella Flowers",
      "Dekbedovertrek Edvard Blauw",
      "Dekbedovertrek Uni Satin Wit",
      "Dekbedovertrek Berlin Wit",
      "Dekbedovertrek Bianco",
      "Dekbedovertrek Breccia",
      "Dekbedovertrek Nero",
      "Dekbedovertrek Katoen Durk",
      "Jersey hoeslaken",
      "Double Jersey hoeslaken",
      "Percale hoeslaken",
      "Katoen Satijn hoeslaken",
      "Waterdicht hoeslaken",
      "Kussensloop Katoen",
      "Kussensloop Katoen Satijn",
      "OrthiFlex Pillow",
      "Memory Foam Pillow",
      "3D Sense Pillow",
      "Hotel Verenkussen",
      "Verkoelend Qmax oplegmatras",
      "Badjas Soft Terry",
      "Satijnen beauty set",
      "Draagbare vernevelaar",
      "Draagbare vernevelaar Kids",
      "Gift voucher",
      "Sierkussen",
    ]);
  });

  it("heeft elke familie in een bestaande categorie en geen sleutel dubbel", () => {
    const slugs = CATEGORIEEN.map((c) => c.slug);
    // De gift voucher heeft geen categoriepagina: het menu gaat direct naar het product.
    for (const f of WINKEL_FAMILIES.filter((x) => x.category !== "gift-vouchers")) expect(slugs).toContain(f.category);
    expect(new Set(WINKEL_FAMILIES.map((f) => f.slug)).size).toBe(WINKEL_FAMILIES.length);
    for (const g of MENUGROEPEN) expect(g.id === "gift-vouchers" || CATEGORIEEN.some((c) => c.menu === g.id)).toBe(true);
  });

  it("gebruikt voor elk product de slug van de huidige winkel", () => {
    const slugs = new Map(MOMENTOPNAME.map((p) => [p.id, p.slug]));
    for (const f of WINKEL_FAMILIES) for (const lid of f.members) if (lid.productId !== null) expect(slugs.get(lid.productId), `${f.slug} ${lid.productId}`).toBe(lid.slug);
  });

  it("toont elk product uit de winkel precies één keer", () => {
    const ids = WINKEL_FAMILIES.flatMap((f) => f.members.map((m) => m.productId)).filter((id) => id !== null);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(MOMENTOPNAME.map((p) => p.id).sort());
  });
});

describe("bundeling van kleuren", () => {
  it("bundelt Jersey, Percale, Satijn, Washed en slopen tot één kaart en één pagina", () => {
    for (const [sleutel, aantal] of [["jersey-hoeslaken", 9], ["percale-hoeslaken", 3], ["satijn-hoeslaken", 3], ["washed-katoen-dekbedovertrek", 3], ["katoensatijn-kussenslopen", 7]] as const) {
      const p = pak(echt, sleutel);
      expect(p.kleuren, sleutel).toHaveLength(aantal);
      expect(kaartenVan(p)).toHaveLength(1);
      expect(paginaSlugs([p])).toEqual([p.slug]);
    }
  });

  it("geeft lakensets en sierkussens per kleur een eigen kaart en pagina", () => {
    expect(kaartenIn(echt, "lakensets").map((k) => k.slug).sort()).toEqual(["4-delige-beddengoedset-bamboe-katoen-cloud-white", "signature-4-delige-beddengoedset-desert-brown", "signature-4-delige-beddengoedset-ocean-teal"]);
    expect(kaartenIn(demo, "sierkussens").map((k) => k.naam)).toEqual(SIERKUSSENS.members.map((m) => `Sierkussen ${m.color}`));
  });

  it("zet de kleur van één product niet bij de specificaties van de bundel", () => {
    const [p] = uit([7431, 13, { specs: [["Kleur", "Wit"], ["Hoekhoogte", "30 cm"]] }]);
    expect(p.specificaties).toEqual([["Hoekhoogte", "30 cm"]]);
  });

  it("stuurt een gebundelde kleur door met de kleur gekozen", () => {
    expect(productpagina(echt, "hoeslaken-jersey-paars")).toEqual({ soort: "doorverwijzing", naar: "/product/hoeslaken-jersey-wit?kleur=paars" });
    const p = productpagina(echt, "hoeslaken-jersey-wit", "paars");
    expect(p?.soort === "pagina" && [p.kleur?.naam, p.titel, p.canoniek]).toEqual(["Paars", "Jersey hoeslaken", "/product/hoeslaken-jersey-wit"]);
    expect(productpagina(echt, "bestaat-niet")).toBeNull();
  });

  it("opent een onbekende kleur in het adres op de eerste kleur die op voorraad is", () => {
    const w = uit([7431, [[1, { Maat: "140 x 200 cm" }, 15, "outofstock"]]], [4433, [[2, { Maat: "140 x 200 cm" }, 15]]]);
    const p = productpagina(w, "hoeslaken-jersey-wit", "bestaat-niet");
    expect(p?.soort === "pagina" && p.kleur?.naam).toBe("Paars");
  });

  it("kent de kleuren van de dekbedset uit de varianten, met per kleur de eigen foto's", () => {
    const p = pak(echt, "deluxe-percale-dekbedset");
    expect(p.kleuren.map((k) => k.naam)).toEqual(["Beige", "Taupe Bruin"]);
    for (const k of p.kleuren) {
      const ander = Object.entries(FOTOS_PER_KLEUR[p.slug]).filter(([naam]) => naam !== k.naam).flatMap(([, v]) => v);
      expect(k.fotos.length).toBeGreaterThan(0);
      for (const f of k.fotos) expect(ander.some((begin) => bestandsnaam(f.src).startsWith(begin))).toBe(false);
    }
  });
});

describe("prijzen en voorraad", () => {
  const lakenset = (...v: NonNullable<Exclude<Parameters<typeof product>[1], number>>) => uit([20559, v])[0];

  it("toont de laagste prijs die echt te bestellen is", () => {
    const p = lakenset([1, { Maat: "160 x 200 cm" }, 89, "outofstock"], [2, { Maat: "180 x 200 cm" }, 99], [3, { Maat: "200 x 200 cm" }, 109]);
    expect(laagstePrijs(p)).toBe(9900);
    expect(kaart(p, "Desert Brown", { srdPerUsd: 39, eurPerUsd: 0.92 })).toMatchObject({ prijsUsdCents: 9900, prijsSrd: 3861, filtermaten: ["180 × 200 cm", "200 × 200 cm"] });
  });

  it("valt terug op de laagste winkelprijs als alles uitverkocht is, en zet de kaart achteraan", () => {
    const w = uit([20559, [[1, { Maat: "160 x 200 cm" }, 89, "outofstock"]]], [20518, [[2, { Maat: "160 x 200 cm" }, 95]]]);
    const k = kaartenIn(w, "lakensets");
    expect(k.map((x) => [x.naam, x.prijsUsdCents, x.voorraad])).toEqual([["Bamboekatoen lakenset Ocean Teal", 9500, "op-voorraad"], ["Bamboekatoen lakenset Desert Brown", 8900, "uitverkocht"]]);
  });

  it("rekent bij kussens met één stuk, ook als een bundel per stuk goedkoper is", () => {
    const [p] = uit([19021, [[1, { Aantal: "1 kussen" }, 60], [2, { Aantal: "2 kussens" }, 108], [4, { Aantal: "4 kussens" }, 200]]]);
    expect(laagstePrijs(p)).toBe(6000);
    // Het Memory Foam Pillow verkopen we per 1 of 2; de bundel van 4 uit de winkel blijft verborgen.
    expect(staffel(p).map((s) => [s.aantal, s.variant.prijsUsdCents, s.bespaarUsdCents, s.procent])).toEqual([[1, 6000, 0, 0], [2, 10800, 1200, 10]]);
  });

  it("verzint geen korting: kost een bundel evenveel als losse kussens, dan is er niets te besparen", () => {
    const [p] = uit([23162, [[1, { Aantal: "1 kussen" }, 50], [2, { Aantal: "2 kussens" }, 100]]]);
    expect(staffel(p).map((s) => s.procent)).toEqual([0, 0]);
    expect(staffel(uit([23160, 48])[0])).toEqual([]);
  });

  it("zegt pas bijna uitverkocht als dat voor alles geldt wat er nog is", () => {
    expect(voorraadVanProduct(lakenset([1, { Maat: "160 x 200 cm" }, 89, "instock", 2], [2, { Maat: "180 x 200 cm" }, 99]))).toBe("op-voorraad");
    const schaars = lakenset([1, { Maat: "160 x 200 cm" }, 89, "instock", 2], [2, { Maat: "180 x 200 cm" }, 99, "outofstock"]);
    expect(voorraadVanProduct(schaars)).toBe("bijna-uitverkocht");
    expect(schaars.varianten.map((v) => v.over)).toEqual([2, null]);
    expect(voorraadVanProduct(lakenset([1, { Maat: "160 x 200 cm" }, 89, "onbackorder"]))).toBe("nalevering");
  });

  it("neemt een aantal alleen over als de winkel het bijhoudt en het weinig is", () => {
    const raw = (x: object) => mapProduct({ id: 1, slug: "a", name: "A", status: "publish", type: "simple", price: "10", regular_price: "10", stock_status: "instock", images: [], short_description: "", ...x } as never, [])?.stockLeft;
    expect(raw({ manage_stock: true, stock_quantity: 2 })).toBe(2);
    expect(raw({ manage_stock: true, stock_quantity: 3 })).toBeUndefined();
    expect(raw({ manage_stock: true, stock_quantity: 5, low_stock_amount: 5 })).toBe(5);
    expect(raw({ manage_stock: false, stock_quantity: 1 })).toBeUndefined();
    expect(raw({ manage_stock: true, stock_quantity: 0, stock_status: "outofstock" })).toBeUndefined();
  });
});

describe("keuze en winkelmand", () => {
  const [jersey] = uit([7431, [[11, { Maat: "190/200 x 200/220 cm" }, 30], [12, { Maat: "80/100 x 200 cm" }, 13]]]);

  it("kiest bij hoeslakens geen maat vooraf en bij de rest de eerste die te bestellen is", () => {
    expect(standaardVariant(jersey)).toBeNull();
    const [set] = uit([20559, [[1, { Maat: "160 x 200 cm" }, 89, "outofstock"], [2, { Maat: "180 x 200 cm" }, 99]]]);
    expect(standaardVariant(set)?.variationId).toBe(2);
  });

  it("zet maten van klein naar groot en leest ze terug uit het adres", () => {
    expect(jersey.opties).toEqual([{ naam: "Maat", waarden: ["80/100 × 200 cm", "190/200 × 200/220 cm"] }]);
    for (const p of demo) for (const v of p.varianten) {
      const q = Object.fromEntries(new URL(variantHref(p, v), "https://x.test").searchParams);
      const kleur = p.kleurpagina === "eigen" ? v.kleur : undefined;
      if (Object.keys(v.keuzes).some((n) => p.opties.find((o) => o.naam === n)!.waarden.length > 1)) expect(variantUitAdres(p, q, kleur), variantHref(p, v)).toBe(v);
    }
  });

  it("legt alleen iets direct in de mand als er niets te kiezen valt en het er echt is", () => {
    const [veren] = uit([23160, 48]);
    expect(mandregel(veren)).toMatchObject({ productId: 23160, variationId: 0, qty: 1, priceCents: 4800, name: "Hotel Verenkussen" });
    expect(mandregel(jersey)).toBeNull();
    expect(mandregel(uit([23160, 48, { stockStatus: "onbackorder" }])[0])).toBeNull();
    expect(mandregel(uit([23160, 48, { stockStatus: "outofstock" }])[0])).toBeNull();
  });

  it("maakt nooit een regel van een uitverkochte variant", () => {
    const [p] = uit([20559, [[1, { Maat: "160 x 200 cm" }, 89, "outofstock"]]]);
    expect(naarMandregel(p, p.varianten[0])).toBeNull();
  });
});

describe("producten die nog niet in WooCommerce staan", () => {
  it("zijn in productie onzichtbaar en in de demo gemarkeerd en niet te koop", () => {
    expect(echt.some((p) => p.status === "notConfigured")).toBe(false);
    expect(kaartenIn(echt, "sierkussens")).toEqual([]);
    const s = pak(demo, "sierkussen");
    expect(s.status).toBe("notConfigured");
    expect(s.varianten.map((v) => naarMandregel(s, v)).every((r) => r === null)).toBe(true);
    expect(paginaSlugs(demo).some((x) => x.startsWith("sierkussen"))).toBe(false);
    expect(new Set(s.varianten.map((v) => `${v.keuzes.Vulling} ${v.prijsUsdCents}`))).toEqual(new Set(["Holle vezel 3500", "Donszacht 4200"]));
  });
});

describe("foto's", () => {
  const src = (naam: string) => `https://sleepstore.sr/wp-content/uploads/2026/09/${naam}`;
  it("slaat leveranciersmerk en dubbele over en houdt de volgorde van de winkel", () => {
    const [p] = metWinkelfotos([product(1, 10, { images: ["b.jpg", "taupe-washed4-2048x2048.webp", "a.jpg", "b.jpg"].map((n) => ({ src: src(n), alt: "" })) })], "");
    expect(p.images.map((i) => bestandsnaam(i.src))).toEqual(["b", "a"]);
  });

  it("houdt een foto tegen die nog niemand bekeek, ook onder een bekende naam in een andere map", () => {
    const gezien = gezieneFotos(["2026/09/a-scaled.jpg"]);
    const foto = (pad: string) => ({ src: `https://sleepstore.sr/wp-content/uploads/${pad}`, alt: "" });
    const producten = [product(1, 10, { images: [foto("2026/09/a.jpg"), foto("2026/09/a-2048x1638.webp"), foto("2026/09/a-1.jpg"), foto("2027/02/a.jpg"), foto("2027/02/taupe-washed4.webp"), { src: "/products/x.webp", alt: "" }] })];
    expect(nieuweFotos(producten, gezien)).toEqual(["2026/09/a-1.jpg", "2027/02/a.jpg"]);
    expect(metWinkelfotos(producten, "", gezien)[0].images.map((i) => i.src.split("/uploads/").pop())).toEqual(["2026/09/a.jpg", "2026/09/a-2048x1638.webp", "/products/x.webp"]);
    expect(metWinkelfotos(producten, "")[0].images).toHaveLength(5);
  });

  it("kent elke foto uit de momentopname", () => {
    expect(nieuweFotos(snapshot.products as unknown as Product[], gezieneFotos(Object.keys(fotoMaten)))).toEqual([]);
  });

  it("vindt elke overgeslagen foto niet meer terug in de winkel", () => {
    expect(OVERSLAAN.size).toBe(5);
    const namen = demo.flatMap((p) => [...p.fotos, ...p.kleuren.flatMap((k) => k.fotos)]).map((f) => bestandsnaam(f.src));
    for (const n of OVERSLAAN) expect(namen).not.toContain(n);
  });

  it("verhuist mee met het ingestelde winkeladres, maar laat andere beelden staan", () => {
    expect(opWinkeladres(src("a.jpg"), "https://shop.example.test/")).toBe("https://shop.example.test/wp-content/uploads/2026/09/a.jpg");
    expect(opWinkeladres(src("a.jpg"), "")).toBe(src("a.jpg"));
    expect(opWinkeladres("/products/x.webp", "https://shop.example.test")).toBe("/products/x.webp");
  });

  it("heeft elk eigen beeld echt in public staan, bij een bestaand product", () => {
    const slugs = WINKEL_FAMILIES.flatMap((f) => f.members.map((m) => m.slug));
    for (const [slug, b] of Object.entries(EIGEN_BEELDEN)) {
      expect(slugs).toContain(slug);
      for (const e of [b.kaart, b.klein, b.vrijstaand, b.pakket, ...(b.extra ?? [])]) if (e) for (const s of [e.src, e.vierkant]) if (s) expect(existsSync(`public${s}`), s).toBe(true);
    }
  });

  it("heeft voor elk product een beeld", () => {
    expect(demo.flatMap((p) => kaartenVan(p)).filter((k) => !k.beeld).map((k) => k.naam)).toEqual([]);
  });
});

describe("doorverwijzingen", () => {
  it("gaan nooit via een tussenstap of in een kring, en het doel bestaat", () => {
    const bronnen = new Set(DOORVERWIJZINGEN.map((d) => d.source));
    expect(bronnen.size).toBe(DOORVERWIJZINGEN.length);
    const paginas = new Set(paginaSlugs(echt).map((s) => `/product/${s}`));
    for (const d of DOORVERWIJZINGEN) {
      const pad = d.destination.split(/[?#]/)[0];
      expect(bronnen.has(pad), d.source).toBe(false);
      if (pad.startsWith("/product/") && !pad.includes(":")) expect(paginas.has(pad), d.destination).toBe(true);
    }
  });

  it("bewaart bij een oude kleurpagina de kleur", () => {
    for (const oud of ["/p/hoeslaken-jersey-paars", "/product/hoeslaken-jersey-paars"]) expect(DOORVERWIJZINGEN.find((d) => d.source === oud)).toEqual({ source: oud, destination: "/product/hoeslaken-jersey-wit?kleur=paars", permanent: true });
    // Zelfde uitkomst als de catalogus zelf geeft.
    for (const d of DOORVERWIJZINGEN.filter((x) => x.source.startsWith("/product/"))) expect(productpagina(echt, d.source.split("/")[2])).toEqual({ soort: "doorverwijzing", naar: d.destination });
  });
});

it("vindt een kaart op slug, ook een gebundelde kleur", () => {
  expect(kaartVanSlug(echt, "hoeslaken-jersey-paars")?.naam).toBe("Jersey hoeslaken");
  expect(kaartVanSlug(echt, "signature-4-delige-beddengoedset-ocean-teal")?.naam).toBe("Bamboekatoen lakenset Ocean Teal");
  expect(kaartVanSlug(echt, "weg")).toBeNull();
});

it("past zonder omzetten op de kaart en de vragen van de schermen", () => {
  const kaarten: CardProduct[] = kaartenIn(echt, "hoofdkussens");
  const vragen: VraagAntwoord[] = homepageVragen();
  expect([kaarten.length, vragen.length]).toEqual([4, 8]);
});

describe("kies je maat", () => {
  const korte = (maten: CardProduct["maten"]) => maten?.map((m) => [m.naam, m.uitverkocht, m.regel.productId, m.regel.variationId, m.regel.priceCents]);
  it("levert per maat naam, voorraad, id's en prijs, kleinste eerst", () => {
    const [p] = uit([20559, [[3, { Maat: "200×200 cm (+ 2 kussenslopen), Super King" }, 109], [1, { Maat: "160×200 cm (+ 2 kussenslopen), Queen" }, 89, "outofstock"], [2, { Maat: "180×200 cm (+ 2 kussenslopen), King" }, 99]]]);
    const [k] = kaartenVan(p);
    expect(k.mandregel).toBeNull();
    expect(korte(k.maten)).toEqual([
      ["160 × 200, Queen", true, 20559, 1, 8900],
      ["180 × 200, King", false, 20559, 2, 9900],
      ["200 × 200, Super King", false, 20559, 3, 10900],
    ]);
    expect(k.maten![1].regel).toMatchObject({ qty: 1, name: "Bamboekatoen lakenset", variant: "Desert Brown, 180 × 200 cm" });
  });
  it("alleen als de maat het enige is wat te kiezen valt", () => {
    const maten = (w: WinkelProduct[], sleutel: string) => kaartenVan(pak(w, sleutel))[0].maten;
    expect(maten(echt, "jersey-hoeslaken")).toBeUndefined(); // ook kleuren
    expect(maten(echt, "deluxe-percale-dekbedset")).toBeUndefined();
    expect(kaartenIn(echt, "hoofdkussens").every((k) => !k.maten)).toBe(true); // aantal, geen maat
    // Nalevering en uitverkocht gaan naar de productpagina.
    for (const stand of ["onbackorder", "outofstock"] as const) expect(kaartenVan(uit([20559, [[1, { Maat: "160 x 200 cm" }, 89, stand], [2, { Maat: "180 x 200 cm" }, 99, stand]]])[0])[0].maten).toBeUndefined();
  });
});
