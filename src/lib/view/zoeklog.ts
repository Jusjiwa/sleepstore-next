// Telt afgeronde zoekopdrachten, zodat de winkel ziet wat klanten zoeken en niet vinden. Versturen kost de bezoeker geen tijd
// en een fout blijft stil. Alleen in de browser.
let laatste = "";

/** Eén regel per zoekopdracht: dezelfde opdracht direct achter elkaar telt één keer. */
export function telZoekopdracht(vraag: string, resultaten: number, geklikt = false) {
  const term = vraag.trim().slice(0, 60).trim();
  const sleutel = term.toLowerCase();
  if (term.length < 2 || sleutel === laatste) return;
  laatste = sleutel;
  navigator.sendBeacon?.("/api/search-log", new Blob([JSON.stringify({ term, results: resultaten, clicked: geklikt })], { type: "application/json" }));
}
