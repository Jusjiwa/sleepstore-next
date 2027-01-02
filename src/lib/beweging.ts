// Beweging in script gebruikt dezelfde namen als de CSS: de tijden en curves staan alleen in globals.css (@theme). Bij
// "minder beweging" worden ze daar 0, dus hier is geen aparte controle nodig.

const waarde = (naam: string, el: Element = document.documentElement) => getComputedStyle(el).getPropertyValue(naam).trim();

/** "--duration-slider" in milliseconden, of "--in" en "--uit" van een venster. De browser of de bouw kan 300ms ook als .3s schrijven. */
export const tijd = (...[naam, el]: [`--duration-${string}`] | ["--in" | "--uit", Element]): number => {
  const w = waarde(naam, el);
  return (parseFloat(w) || 0) * (w.endsWith("ms") ? 1 : 1000);
};
export const curve = (naam: `--ease-${string}`): string => waarde(naam) || "ease";

/**
 * Het hupje van het mandje: met een muis bij aanwijzen, met een vinger bij de tik. Het merkje gaat er pas af als het hupje klaar is,
 * zodat het ook afloopt als de muis of vinger al weg is. De klasse "mandje" in globals.css tekent het.
 * vooraf: haalt alvast op wat de knop gaat openen.
 */
export const hupje = (vooraf?: () => void) => {
  const hup = (el: HTMLElement) => {
    if (tijd("--duration-hup")) el.dataset.hup = ""; // bij minder beweging komt er geen eind aan iets dat nooit begint
  };
  return {
    onPointerEnter: (e: { pointerType: string; currentTarget: HTMLElement }) => {
      vooraf?.();
      if (e.pointerType === "mouse") hup(e.currentTarget);
    },
    onPointerDown: (e: { pointerType: string; currentTarget: HTMLElement }) => {
      vooraf?.();
      if (e.pointerType !== "mouse") hup(e.currentTarget);
    },
    onFocus: vooraf,
    onAnimationEnd: (e: { currentTarget: HTMLElement; animationName: string }) => {
      if (e.animationName === "mandje-hup") delete e.currentTarget.dataset.hup;
    },
  };
};
