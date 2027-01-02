// Alleen voor scripts/snelheid.mts, meegegeven met NODE_OPTIONS=--import. De gebouwde site denkt dat de winkel op TESTWINKEL_HOST staat (een
// verzonnen adres onder sleepstore.sr, want next/image haalt terecht geen foto's van localhost). Hier gaat elk verzoek aan dat adres naar
// de nagebootste winkel op deze computer. Alleen de foto's komen echt van sleepstore.sr: openbaar en alleen lezen.
import dns from "node:dns";
import https from "node:https";

const host = process.env.TESTWINKEL_HOST;
const naar = process.env.TESTWINKEL_NAAR;
const ECHT = "sleepstore.sr";
if (host && naar) {
  const { fetch } = globalThis;
  globalThis.fetch = (wat, opties) => {
    const url = new URL(wat instanceof Request ? wat.url : wat);
    if (url.host !== host) return fetch(wat, opties);
    const nieuw = naar + url.pathname + url.search;
    return fetch(wat instanceof Request ? new Request(nieuw, wat) : nieuw, opties);
  };
  // next/image: zoekt eerst op of het adres niet naar het eigen netwerk wijst, en haalt de foto dan met https.request.
  const { lookup } = dns.promises;
  dns.promises.lookup = (naam, ...rest) => lookup(naam === host ? ECHT : naam, ...rest);
  const { request } = https;
  https.request = (url, opties, ...rest) => {
    if (!(url instanceof URL) || url.host !== host || !url.pathname.startsWith("/wp-content/uploads/")) return request(url, opties, ...rest);
    return request(new URL(url.pathname, `https://${ECHT}`), { ...opties, lookup: opties.lookup && ((_, ...v) => opties.lookup(host, ...v)) }, ...rest);
  };
}
