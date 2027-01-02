// Van een Lighthouse uitslag naar een rij in de tabel, en van alle rijen naar json en markdown. Gedeeld door scripts/snelheid.mts (deze
// computer) en scripts/snelheid-live.mts (PageSpeed Insights), zodat de twee tabellen naast elkaar te leggen zijn.
import { mkdirSync, writeFileSync } from "node:fs";

export type Vorm = "mobiel" | "desktop";
const ONDERDELEN = ["performance", "accessibility", "best-practices", "seo"] as const;
const GEWICHT = { js: "Script", css: "Stylesheet", letters: "Font", beelden: "Image", html: "Document" } as const;
/* eslint-disable @typescript-eslint/no-explicit-any -- de uitslag van Lighthouse heeft geen types die bij beide bronnen passen. */
type Lhr = any;

export interface Meting {
  scores: number[];
  fcp: number; lcp: number; tbt: number; cls: number; si: number;
  lcpElement: string;
  /** Verstuurde bytes per soort. Met inlineCss zit de CSS in de html. */
  gewicht: Record<keyof typeof GEWICHT, number>;
  /** Verzoeken naar een ander adres dan de site, met het moment (ms na de start). */
  derden: string[];
  /** Alles wat punten kost, met wat Lighthouse erover zegt. */
  fouten: string[];
}

export function lees(lhr: Lhr): Meting {
  const a = lhr.audits;
  if (lhr.runtimeError) throw new Error(`${lhr.runtimeError.code}: ${lhr.runtimeError.message}`);
  const verzoeken: Lhr[] = a["network-requests"]?.details?.items ?? [];
  const eigen = new URL(lhr.finalDisplayedUrl ?? lhr.finalUrl).host;
  const getal = (id: string) => a[id]?.numericValue ?? NaN;
  const knopen = (a["lcp-breakdown-insight"]?.details?.items ?? []).find((i: Lhr) => i.type === "node");
  return {
    scores: ONDERDELEN.map((o) => (lhr.categories[o] ? Math.round(lhr.categories[o].score * 100) : NaN)),
    fcp: getal("first-contentful-paint"), lcp: getal("largest-contentful-paint"), tbt: getal("total-blocking-time"), cls: getal("cumulative-layout-shift"), si: getal("speed-index"),
    lcpElement: knopen ? `${knopen.selector} (${String(knopen.nodeLabel).slice(0, 60).replace(/\s+/g, " ")})` : "",
    gewicht: Object.fromEntries(Object.entries(GEWICHT).map(([k, soort]) => [k, verzoeken.filter((v) => v.resourceType === soort).reduce((n, v) => n + (v.transferSize ?? 0), 0)])) as Meting["gewicht"],
    derden: verzoeken.filter((v) => /^https?:/.test(v.url) && new URL(v.url).host !== eigen).map((v) => `${new URL(v.url).host} op ${Math.round(v.networkRequestTime ?? 0)} ms`),
    fouten: ONDERDELEN.flatMap((o) =>
      (lhr.categories[o]?.auditRefs ?? [])
        .filter((r: Lhr) => r.weight > 0 && a[r.id].score !== null && a[r.id].score < (o === "performance" ? 0.995 : 1))
        .map((r: Lhr) => `${r.id} ${a[r.id].displayValue ?? ""}${o === "performance" ? "" : ` ${(a[r.id].details?.items ?? []).slice(0, 3).map((i: Lhr) => i.node?.snippet ?? i.description ?? (typeof i.source === "string" ? i.source : "")).join(" | ").replace(/\s+/g, " ").slice(0, 300)}`}`.trim()),
    ),
  };
}

export const mediaan = (reeks: number[]) => {
  const r = reeks.filter((n) => !Number.isNaN(n)).sort((x, y) => x - y);
  return r.length ? (r[(r.length - 1) >> 1] + r[r.length >> 1]) / 2 : NaN;
};
const spreiding = (reeks: number[], toon: (n: number) => string) => {
  const r = reeks.filter((n) => !Number.isNaN(n));
  const [laag, hoog] = [toon(Math.min(...r)), toon(Math.max(...r))];
  return laag === hoog ? laag : `${toon(mediaan(r))} (${laag} tot ${hoog})`;
};
const vaakst = (reeks: string[]) => [...new Set(reeks)].sort((x, y) => reeks.filter((r) => r === y).length - reeks.filter((r) => r === x).length)[0] ?? "";

export interface Rij { pagina: string; vorm: Vorm; metingen: Meting[]; /** Waarom SEO hier geen 100 kan zijn. */ noindex?: boolean; fout?: string }

/** Schrijft <map>/<naam>.json (alle losse metingen) en <map>/<naam>.md (de tabel). */
export function schrijf(map: string, naam: string, kop: string[], rijen: Rij[]) {
  const s = (n: number) => `${(n / 1000).toFixed(2).replace(".", ",")} s`;
  const ms = (n: number) => `${Math.round(n)} ms`;
  const kb = (n: number) => String(Math.round(n / 1024));
  const heel = (n: number) => String(Math.round(n));
  const regels = rijen.map(({ pagina, vorm, metingen: m, noindex, fout }) => {
    if (!m.length) return `| ${pagina} | ${vorm} | ${fout ?? "niet gemeten"} |${" |".repeat(12)}`;
    const per = (k: "lcp" | "fcp" | "tbt" | "cls" | "si") => m.map((x) => x[k]);
    const g = (k: keyof Meting["gewicht"]) => kb(mediaan(m.map((x) => x.gewicht[k])));
    return `| ${[
      pagina, vorm, ...ONDERDELEN.map((_, i) => spreiding(m.map((x) => x.scores[i]), heel) + (i === 3 && noindex ? " *" : "")),
      spreiding(per("lcp"), s), spreiding(per("tbt"), ms), spreiding(per("cls"), (n) => n.toFixed(3).replace(".", ",")), spreiding(per("si"), s), [g("js"), g("css"), g("letters"), g("beelden"), g("html")].join(" / "), `\`${vaakst(m.map((x) => x.lcpElement)).replaceAll("|", "/") || "onbekend"}\``,
    ].join(" | ")} |`;
  });
  const gemeten = rijen.filter((r) => r.metingen.length);
  const fouten = gemeten.map((r) => [`${r.pagina} ${r.vorm}`, [...new Set(r.metingen.flatMap((m) => m.fouten))]] as const).filter(([, f]) => f.length);
  const derden = gemeten.filter((r) => r.metingen.some((m) => m.derden.length)).map((r) => `* ${r.pagina} ${r.vorm}: ${r.metingen.find((m) => m.derden.length)!.derden.join(", ")}`);
  const onder = gemeten.filter((r) => ONDERDELEN.some((_, i) => !(i === 3 && r.noindex) && mediaan(r.metingen.map((m) => m.scores[i])) < 100));
  mkdirSync(map, { recursive: true });
  writeFileSync(`${map}${naam}.json`, JSON.stringify({ kop, rijen }, null, 1));
  writeFileSync(
    `${map}${naam}.md`,
    [
      `# ${naam}`, "", ...kop.map((k) => `* ${k}`), `* Mediaan, met laagste en hoogste tussen haakjes als ze verschillen. Gewicht in kB, zoals verstuurd.`,
      `* \\* Deze pagina staat bewust op noindex (persoonlijk of functioneel). Lighthouse trekt daar SEO punten voor af (is-crawlable), dus 100 kan daar niet.`, "",
      `**${gemeten.length - onder.length} van ${gemeten.length} rijen op 100 (mediaan).** Niet op 100: ${onder.map((r) => `${r.pagina} ${r.vorm}`).join(", ") || "geen"}.`, "",
      "| Pagina | Vorm | Performance | Toegankelijk | Best practices | SEO | LCP | TBT | CLS | Speed Index | js / css / letters / beelden / html | LCP element |", `|${"---|".repeat(12)}`, ...regels, "",
      "## Wat punten kost", "", ...fouten.map(([p, f]) => `* ${p}: ${f.join("; ")}`), "", "## Verzoeken naar andere adressen tijdens het laden", "", ...(derden.length ? derden : ["* geen"]), "",
    ].join("\n"),
  );
  return onder;
}
