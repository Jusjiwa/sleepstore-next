// Gestructureerde data (JSON LD) voor Google. Pure functies: geef ze de gegevens die ook zichtbaar op de pagina staan.
// Gecontroleerd tegen Google Search Central op 2 januari 2027 (product-variants, merchant-listing, local-business,
// return-policy, shipping-policy, organization, breadcrumb, site-names). Bronnen staan in docs/catalogus.md.
// Nooit aggregateRating of review: de winkel heeft geen eigen, controleerbare productrecensies.
import { categorie } from "@/config/categorieen";
import { SITE } from "@/config/site";
import { vasteBedragen } from "@/config/omgeving";
import { BEZORGKOSTEN_USD_CENTS } from "@/content/vragen";
import { bestandsnaam } from "@/lib/catalog/fotos";
import { keuzeTekst, naamMetKleur, variantHref, type Foto, type Productpagina, type Voorraad, type WinkelProduct, type WinkelVariant } from "@/lib/catalog/winkel";
import { centsToDecimalString } from "@/lib/money";

export type JsonLd = { "@type": string } & Record<string, unknown>;
type Pagina = Extract<Productpagina, { soort: "pagina" }>;

/** Zet één of meer blokken om in de inhoud van <script type="application/ld+json">. Veilig tegen "</script>" in een tekst. */
export function jsonLdTekst(...blokken: (JsonLd | null)[]): string {
  const graaf = blokken.filter((b): b is JsonLd => b !== null);
  const data = graaf.length === 1 ? { "@context": "https://schema.org", ...graaf[0] } : { "@context": "https://schema.org", "@graph": graaf };
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

const schema = (naam: string) => `https://schema.org/${naam}`;
const volledig = (pad: string, basis: string) => (/^https?:/.test(pad) ? pad : `${basis.replace(/\/+$/, "")}${pad}`);

// ---- Winkel, organisatie en site ----

const DAGEN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** De organisatie achter de winkel. */
export const organisatie = (basis: string = SITE.url): JsonLd => ({
  "@type": "Organization",
  "@id": volledig("/#organisatie", basis),
  name: SITE.name,
  legalName: SITE.legalName,
  url: volledig("/", basis),
  logo: { "@type": "ImageObject", url: volledig("/brand/sleepstore-logo.png", basis), width: 1478, height: 371 },
  sameAs: SITE.socials.map((s) => s.url),
});

/**
 * De winkel in Hermitage Mall, voor de homepage en de contactpagina. Ruilen en bezorgen staan hier één keer voor alle
 * producten, zo raadt Google het aan. Coördinaten en prijsklasse ontbreken: die zijn niet aangeleverd.
 * Ruilen is alleen een link naar de voorwaarden. Met het aantal dagen erbij toont Google "3 dagen retour" zonder erbij te zeggen dat
 * het ongeopend moet zijn en niet uit een aanbieding; zo is het nooit stelliger dan de voorwaarden zelf.
 * bezorgkostenUsdCents: (await bezorgen()).kostenUsdCents. Zonder bedrag staat bezorgen er in de echte winkel niet in.
 */
export const winkelgegevens = (basis: string = SITE.url, bezorgkostenUsdCents: number | undefined = vasteBedragen() ? BEZORGKOSTEN_USD_CENTS : undefined): JsonLd => ({
  "@type": "HomeGoodsStore",
  "@id": volledig("/#winkel", basis),
  name: SITE.name,
  url: volledig("/", basis),
  image: volledig("/products/winkel/sleepstore-winkel-hermitage-mall.webp", basis),
  logo: volledig("/brand/sleepstore-logo.png", basis),
  telephone: SITE.phone.tel,
  email: SITE.email,
  address: { "@type": "PostalAddress", streetAddress: SITE.adres.regel, addressLocality: SITE.address.city, addressCountry: "SR" },
  hasMap: SITE.mapsUrl,
  openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: DAGEN.map(schema), opens: `${SITE.uren.van}:00`, closes: `${SITE.uren.tot}:00` }],
  currenciesAccepted: "SRD, USD, EUR",
  sameAs: SITE.socials.map((s) => s.url),
  parentOrganization: { "@id": volledig("/#organisatie", basis) },
  hasMerchantReturnPolicy: {
    "@type": "MerchantReturnPolicy",
    merchantReturnLink: volledig("/algemene-voorwaarden", basis),
  },
  ...(bezorgkostenUsdCents === undefined
    ? {}
    : {
        hasShippingService: {
          "@type": "ShippingService",
          name: "Bezorgen op zaterdag",
          description: "Bezorgen kan op zaterdag en alleen binnen Paramaribo.",
          fulfillmentType: schema("FulfillmentTypeDelivery"),
          shippingConditions: {
            "@type": "ShippingConditions",
            shippingDestination: { "@type": "DefinedRegion", addressCountry: "SR", addressRegion: "PM" },
            shippingRate: { "@type": "MonetaryAmount", value: centsToDecimalString(bezorgkostenUsdCents), currency: "USD" },
          },
        },
      }),
});

/** De naam van de site in Google. Alleen op de homepage. */
export const website = (basis: string = SITE.url): JsonLd => ({
  "@type": "WebSite",
  "@id": volledig("/#website", basis),
  name: SITE.name,
  url: volledig("/", basis),
  inLanguage: "nl",
  publisher: { "@id": volledig("/#organisatie", basis) },
});

export const homepageBlokken = (basis?: string, bezorgkostenUsdCents?: number): JsonLd[] => [website(basis), organisatie(basis), winkelgegevens(basis, bezorgkostenUsdCents)];
export const contactBlokken = (basis?: string, bezorgkostenUsdCents?: number): JsonLd[] => [organisatie(basis), winkelgegevens(basis, bezorgkostenUsdCents)];

// ---- Kruimelpad ----

export interface Kruimel {
  naam: string;
  pad: string;
}

/** Zichtbaar pad en gestructureerd pad uit dezelfde lijst, zodat ze niet kunnen verschillen. */
export function kruimelsVoorProduct({ product, titel, canoniek }: Pick<Pagina, "product" | "titel" | "canoniek">): Kruimel[] {
  const c = categorie(product.categorie); // geen bij de gift voucher
  return [{ naam: "Home", pad: "/" }, ...(c ? [{ naam: c.naam, pad: c.href }] : []), { naam: titel, pad: canoniek }];
}
export const kruimelsVoorPagina = (naam: string, pad: string): Kruimel[] => [{ naam: "Home", pad: "/" }, { naam, pad }];

/** null bij minder dan twee stappen: dat is voor Google geen pad. */
export const kruimelpad = (kruimels: Kruimel[], basis: string = SITE.url): JsonLd | null =>
  kruimels.length < 2 ? null : { "@type": "BreadcrumbList", itemListElement: kruimels.map((k, i) => ({ "@type": "ListItem", position: i + 1, name: k.naam, item: volledig(k.pad, basis) })) };

// ---- Product ----

const BESCHIKBAAR: Record<Voorraad, string> = { "op-voorraad": "InStock", "bijna-uitverkocht": "LimitedAvailability", uitverkocht: "OutOfStock", nalevering: "BackOrder" };

/** Producten waarvan de winkel zelf zegt dat ze van Dutch Caribbean Bedding zijn. Bij andere producten noemen we geen merk. */
const DUTCH_CARIBBEAN_BEDDING: ReadonlySet<string> = new Set(["bamboekatoen-lakenset", "cryotex-cooling-dekbed", "cryotex-orthiflex-kussen", "cryotex-memory-foam-kussen", "3d-sense-kussen", "sierkussen"]);

/** Waarin varianten van elkaar verschillen, in de woorden die Google kent. */
const VERSCHIL: Record<string, string> = { Maat: "size", Vulling: "material" };

const sku = (v: WinkelVariant) => String(v.variationId || v.productId);
const aanbod = (p: WinkelProduct, v: WinkelVariant, basis: string): JsonLd => ({
  "@type": "Offer",
  url: volledig(variantHref(p, v), basis),
  price: centsToDecimalString(v.prijsUsdCents),
  priceCurrency: "USD",
  availability: schema(BESCHIKBAAR[v.voorraad]),
  itemCondition: schema("NewCondition"),
});
/** Foto's voor Google; een te kleine foto (onder 50.000 pixels) keurt Google af. */
const beelden = (fotos: Foto[], basis: string, max = 10) => {
  const goed = [...new Map(fotos.filter((f) => f.breedte * f.hoogte >= 50_000).map((f) => [bestandsnaam(f.src), f])).values()].slice(0, max);
  return goed.length ? { image: goed.map((f) => volledig(f.src, basis)) } : {};
};

/**
 * Het product van deze pagina. Verschillen de varianten in maat, kleur of vulling, dan een ProductGroup met elke variant en
 * zijn eigen prijs, voorraad en adres; anders een gewoon Product. null bij ontwerpgegevens: die bestaan niet in de winkel.
 */
export function productgegevens({ product: p, kleur, canoniek }: Pick<Pagina, "product" | "kleur" | "canoniek">, basis: string = SITE.url): JsonLd | null {
  if (p.status !== "te-koop") return null;
  const merk = DUTCH_CARIBBEAN_BEDDING.has(p.sleutel) ? { brand: { "@type": "Brand", name: "Dutch Caribbean Bedding" } } : {};
  const eigenPagina = p.kleurpagina === "eigen" && kleur !== null;
  const hier = eigenPagina ? p.varianten.filter((v) => v.kleur === kleur.naam) : p.varianten;
  const fotosVan = (v: WinkelVariant) => p.kleuren.find((k) => k.naam === v.kleur)?.fotos ?? p.fotos;
  // Keurmerken en "anti" claims pas als het bewijs er is (SEO document).
  const specificaties = p.specificaties.filter(([naam]) => !/keurmerk|certific|^anti|^aantal stuks/i.test(naam));
  const specs = specificaties.length ? { additionalProperty: specificaties.map(([naam, waarde]) => ({ "@type": "PropertyValue", name: naam, value: waarde })) } : {};

  const verschil = [
    ...(new Set(p.varianten.map((v) => v.kleur)).size > 1 ? ["color"] : []),
    ...p.opties.filter((o) => o.waarden.length > 1 && VERSCHIL[o.naam]).map((o) => VERSCHIL[o.naam]),
  ];
  if (verschil.length === 0) {
    // Kussens per aantal: het product is één kussen. Een bundel is voor Google een ander product, dus die laten we weg.
    const perStuk = p.opties.some((o) => o.naam === "Aantal") ? hier.filter((v) => /^1\b/.test(v.keuzes.Aantal ?? "")) : hier;
    const lijst = perStuk.length ? perStuk : hier.slice(0, 1);
    return {
      "@type": "Product",
      name: p.naam,
      description: p.regel,
      url: volledig(canoniek, basis),
      ...beelden(fotosVan(lijst[0]), basis),
      sku: String(lijst[0].productId),
      ...merk,
      ...specs,
      offers: lijst.length === 1 ? aanbod(p, lijst[0], basis) : lijst.map((v) => aanbod(p, v, basis)),
    };
  }
  const variant = (v: WinkelVariant): JsonLd => ({
    "@type": "Product",
    name: [naamMetKleur(p, v.kleur || undefined), ...Object.values(v.keuzes)].join(", "),
    description: [`${keuzeTekst(v)}.`, p.regel].join(" "),
    sku: sku(v),
    // Drie is genoeg: een hoeslaken heeft tientallen varianten en elk adres telt mee in de grootte van de pagina.
    ...beelden(fotosVan(v), basis, 3),
    ...(v.kleur ? { color: v.kleur } : {}),
    ...(v.keuzes.Maat ? { size: v.keuzes.Maat } : {}),
    ...(v.keuzes.Vulling ? { material: v.keuzes.Vulling } : {}),
    offers: aanbod(p, v, basis),
  });
  const elders = eigenPagina ? p.varianten.filter((v) => v.kleur !== kleur.naam) : [];
  return {
    "@type": "ProductGroup",
    "@id": volledig(`/#${p.sleutel}`, basis),
    name: p.naam,
    description: p.regel,
    productGroupID: p.sleutel,
    variesBy: verschil.map(schema),
    // Google: geen adres op de groep als de varianten over meer pagina's verdeeld zijn.
    ...(eigenPagina ? {} : { url: volledig(canoniek, basis) }),
    ...merk,
    ...specs,
    hasVariant: [...hier.map(variant), ...elders.map((v) => ({ "@type": "Product", url: volledig(variantHref(p, v), basis) }))],
  };
}

/** Alles voor een productpagina: het product en het kruimelpad. */
export const productBlokken = (pagina: Pagina, basis?: string): (JsonLd | null)[] => [productgegevens(pagina, basis), kruimelpad(kruimelsVoorProduct(pagina), basis)];
