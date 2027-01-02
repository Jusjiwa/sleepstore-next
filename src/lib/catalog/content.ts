// Haalt uit de productteksten van WooCommerce (HTML uit de editor, Gutenberg of Elementor) de onderdelen die de
// productpagina toont: verhaalblokken (kop, alinea's, foto), uitklappers en specificaties. Alles wordt platte tekst;
// er gaat nooit HTML uit WordPress rechtstreeks de pagina in.
// Geen imports met een alias: scripts/catalog-snapshot.mts gebruikt dit bestand ook, buiten Next om.

export interface StoryBlock {
  title: string;
  paragraphs: string[];
  /** Foto uit de tekst zelf, als die er is. Anders kiest de pagina een foto uit de galerij. */
  image: string | null;
}

export interface DetailSection {
  title: string;
  paragraphs: string[];
  /** Opsomming; "Materiaal: 100% katoen" blijft één regel. */
  items: string[];
}

export interface ProductContent {
  /** Eén of twee zinnen uit het overzicht, voor onder de titel en voor zoekmachines. */
  intro: string;
  story: StoryBlock[];
  details: DetailSection[];
}

const ENTITIES: Record<string, string> = { amp: "&", nbsp: " ", quot: '"', lt: "<", gt: ">", rsquo: "’", lsquo: "‘", ndash: "–", mdash: "–", eacute: "é", euml: "ë", times: "×", reg: "®", trade: "™", deg: "°", hellip: "…" };

export function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m);
}

/** Platte tekst uit een stukje HTML. Leveranciersnamen gaan eruit; een liggend streepje tussen woorden wordt een komma. */
export function plain(html: string): string {
  const text = decodeEntities(
    html
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+[–—-]\s+/g, ", ")
    .replace(/\b(Dream[\s-]?house|Prima[\s-]?vera)\b\s*/gi, "")
    .replace(/\bO EKO/g, "OEKO")
    // De eigenaar voert CryoTex met © (23 december 2026), niet met ™.
    .replace(/CryoTex\s?[™®]/g, "CryoTex©")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!?:;])/g, "$1")
    .trim();
  return /[{}<>]/.test(text) ? "" : text;
}

const SKIP_HEADING = /recensie|review|beoordeeld|hulp of advies|uitgelegd in|veelgestelde|vragen|klanten|bestel|aanbieding|garantie/i;
const SPEC_HEADING = /specificatie|kenmerken|eigenschappen|materia|onderhoud|wasvoorschrift|in de (doos|verpakking)|inhoud|maat/i;

interface Token {
  kind: "h" | "p" | "li" | "img";
  text: string;
}

function tokens(html: string): Token[] {
  const out: Token[] = [];
  const clean = html.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  const re = /<(h[2-4])\b[^>]*>([\s\S]*?)<\/\1>|<p\b([^>]*)>([\s\S]*?)<\/p>|<li\b[^>]*>([\s\S]*?)<\/li>|<img\b[^>]*?\bsrc="([^"]+)"[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    if (m[1]) out.push({ kind: "h", text: plain(m[2]) });
    else if (m[4] !== undefined) {
      // Het kleine label boven een kop ("Perfecte pasvorm") in de Gutenberg kolommen slaan we over.
      if (/class="[^"]*\btitle\b/.test(m[3] ?? "")) continue;
      // Een alinea waar een foto in zit: de foto telt, de tekst eromheen ook.
      const img = /<img\b[^>]*?\bsrc="([^"]+)"/i.exec(m[4]);
      if (img) out.push({ kind: "img", text: img[1] });
      const text = plain(m[4]);
      if (text) out.push({ kind: "p", text });
    } else if (m[5] !== undefined) {
      const text = plain(m[5]);
      if (text) out.push({ kind: "li", text });
    } else if (m[6]) out.push({ kind: "img", text: m[6] });
  }
  return out;
}

/** Adres van een foto veilig maken: bestandsnamen uit WordPress bevatten soms tekens als ™, en die mogen niet kaal in een HTTP header. */
export const safeUrl = (src: string) => encodeURI(decodeURI(src));

const isPhoto = (src: string) => /^https:\/\/[^"'\s]+\/wp-content\/uploads\/[^"'\s]+\.(jpe?g|png|webp|avif)$/i.test(src) && !/icon|logo|whatsapp|badge|star|rating|check/i.test(src);
const sentenceCase = (s: string) => {
  // "Nooit Meer Een Losse Hoek" wordt "Nooit meer een losse hoek"; merknamen in hoofdletters blijven staan.
  const words = s.split(" ");
  const long = words.filter((w) => w.length > 3);
  const titled = words.length > 2 && long.length > 1 && long.every((w) => /^[A-ZÀ-Ý]/.test(w));
  if (!titled) return s;
  return words.map((w, i) => (i === 0 || /[A-Z].*[A-Z]|[®™©]/.test(w) ? w : w.toLowerCase())).join(" ");
};

/** De lange omschrijving: blokken met een kop. Blokken met lopende tekst worden verhaal, opsommingen worden uitklappers. */
export function parseDescription(html: string): { story: StoryBlock[]; details: DetailSection[] } {
  const story: StoryBlock[] = [];
  const details: DetailSection[] = [];
  let current: (StoryBlock & { items: string[] }) | null = null;
  let pendingImage: string | null = null;
  const blocks: (StoryBlock & { items: string[] })[] = [];
  for (const t of tokens(html)) {
    if (t.kind === "h") {
      current = t.text ? { title: sentenceCase(t.text.replace(/[:.]$/, "")), paragraphs: [], items: [], image: pendingImage } : null;
      if (current) {
        pendingImage = null;
        blocks.push(current);
      }
    } else if (t.kind === "img") {
      if (!isPhoto(t.text)) continue;
      if (current && !current.image) current.image = safeUrl(t.text);
      else pendingImage = safeUrl(t.text);
    } else if (current) {
      if (t.kind === "p") current.paragraphs.push(t.text);
      else current.items.push(t.text);
    }
  }
  for (const b of blocks) {
    if (b.title.length > 80 || SKIP_HEADING.test(b.title)) continue;
    const text = b.paragraphs.filter((p) => p.length >= 30 && p.length <= 600 && !/https?:|bekijk recensies|klik hier/i.test(p));
    const asDetail = b.items.length > 0 || SPEC_HEADING.test(b.title) || /\?$/.test(b.title);
    if (asDetail) {
      if (b.items.length || text.length) details.push({ title: b.title, paragraphs: text.slice(0, 4), items: b.items.slice(0, 14) });
    } else if (text.length && story.length < 4 && !story.some((s) => s.title === b.title)) {
      story.push({ title: /[.!?]$/.test(b.title) ? b.title : `${b.title}.`, paragraphs: text.slice(0, 2), image: b.image });
    }
  }
  return { story, details: details.slice(0, 4) };
}

/** De korte omschrijving: uitklappers (<details>) uit de winkel, of gewoon een alinea met een lijstje. */
export function parseShortDescription(html: string): { intro: string; details: DetailSection[] } {
  const details: DetailSection[] = [];
  const re = /<details\b[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  let m: RegExpExecArray | null;
  let intro = "";
  while ((m = re.exec(html))) {
    const title = plain(m[1]);
    const body = m[2];
    const items = [...body.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((x) => plain(x[1])).filter(Boolean);
    const rest = body.replace(/<(ul|ol)\b[\s\S]*?<\/\1>/gi, " ");
    const paragraphs = rest
      .split(/<\/p>|<p\b[^>]*>/i)
      .map(plain)
      .filter((p) => p.length > 1);
    if (!title || (!items.length && !paragraphs.length)) continue;
    if (!intro && /overzicht|cadeau|over/i.test(title) && paragraphs.length) {
      intro = paragraphs.join(" ");
      continue;
    }
    details.push({ title, paragraphs, items: items.slice(0, 14) });
  }
  if (!details.length && !intro) {
    const withoutCard = html.replace(/<div class="vraag-card">[\s\S]*$/i, "");
    const firstP = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(withoutCard);
    intro = firstP ? plain(firstP[1]) : "";
  }
  return { intro, details: details.slice(0, 5) };
}

export function parseContent(shortDescription: string, description: string): ProductContent {
  const short = parseShortDescription(shortDescription);
  const long = parseDescription(description);
  const titles = new Set(short.details.map((d) => d.title.toLowerCase()));
  return {
    intro: short.intro || long.story[0]?.paragraphs[0] || "",
    story: long.story,
    details: [...short.details, ...long.details.filter((d) => !titles.has(d.title.toLowerCase()))].slice(0, 6),
  };
}

/** Kenmerken die geen keuze zijn (materiaal, hoekhoogte, wasbaar op): rijen voor de specificaties. */
export function specRows(attributes: { name: string; values: string[]; variation: boolean }[]): [string, string][] {
  return attributes
    .filter((a) => !a.variation && a.values.length > 0 && !/^(merk|brand)$/i.test(a.name))
    .map((a): [string, string] => [plain(a.name), a.values.map(plain).filter(Boolean).join(", ")])
    .filter(([name, value]) => name && value && value.length <= 120)
    .slice(0, 12);
}
