// Mag dit adres naar Meta, Google Analytics of Hotjar? Hun scripts lezen zelf het volledige adres, dus een adres met een
// sleutel of een contactgegeven mag ze niet eens laden. De zones (prive) en (kaal) hebben de scripts al niet; dit is het
// slot op de deur voor een oude link van de winkel (/checkout/order-received/123/?key=…) die op een gewone pagina uitkomt.
const PRIVE = /^\/(account|bestelling|betalen)(\/|$)/;
const GEHEIM = /^(key|code|token|login|sig|signature|hash|nonce|_wpnonce|password|wachtwoord|email|e-mail|mail|phone|tel|telefoon|billing_.+)$/i;

/** Waar de klant zijn gegevens invult. De Pixel en Analytics blijven daar wel: InitiateCheckout hoort erbij. */
const GEEN_OPNAME = /^\/afrekenen(\/|$)/;

/** `vraag` is location.search. Campagnecodes (utm_…, fbclid, gclid) blijven gewoon werken. */
export const magMeten = (pad: string, vraag: string): boolean => !PRIVE.test(pad) && ![...new URLSearchParams(vraag).keys()].some((k) => GEHEIM.test(k));

/** Hotjar neemt het scherm op, dus die laadt niet op elke pagina waar de andere twee wel mogen. */
export const magOpnemen = (pad: string, vraag: string): boolean => magMeten(pad, vraag) && !GEEN_OPNAME.test(pad);
