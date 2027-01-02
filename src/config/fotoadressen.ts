// Van welke adressen next/image een foto mag ophalen. Gebruikt in next.config.ts, dus zonder "@/".
const UPLOADS = "/wp-content/uploads/**";
const adres = (hostname: string, port = "", map = "") => ({ protocol: "https" as const, hostname, port, pathname: `${map}${UPLOADS}` });

/**
 * sleepstore.sr en zijn subdomeinen, en daarnaast het ingestelde adres van de winkel (WOOCOMMERCE_URL): verhuist
 * WordPress, dan verhuizen de foto's mee. Alleen https; een leeg of kapot adres voegt niets toe.
 */
export function fotoAdressen(winkel = "") {
  const url = URL.canParse(winkel.trim()) ? new URL(winkel.trim()) : null;
  return [adres("sleepstore.sr"), adres("*.sleepstore.sr"), ...(url?.protocol === "https:" ? [adres(url.hostname, url.port, url.pathname.replace(/\/+$/, ""))] : [])];
}
