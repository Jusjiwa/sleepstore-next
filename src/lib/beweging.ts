// Beweging in script gebruikt dezelfde namen als de CSS: de tijden en curves staan alleen in globals.css (@theme). Bij
// "minder beweging" worden ze daar 0, dus hier is geen aparte controle nodig.

const waarde = (naam: string) => getComputedStyle(document.documentElement).getPropertyValue(naam).trim();

/** "--duration-slider" in milliseconden. De browser of de bouw kan 300ms ook als .3s schrijven. */
export const tijd = (naam: `--duration-${string}`): number => {
  const w = waarde(naam);
  return (parseFloat(w) || 0) * (w.endsWith("ms") ? 1 : 1000);
};
export const curve = (naam: `--ease-${string}`): string => waarde(naam) || "ease";

/**
 * Het hupje van het mandje bij een tik met de vinger; met een muis deed de hover het al. De klasse "mandje" in globals.css
 * tekent het; aan het eind gaat het merkje er weer af, zodat een volgende tik opnieuw telt.
 */
export const hupje = {
  onPointerDown: (e: { pointerType: string; currentTarget: HTMLElement }) => {
    if (e.pointerType !== "mouse") e.currentTarget.dataset.hup = "";
  },
  onAnimationEnd: (e: { currentTarget: HTMLElement; animationName: string }) => {
    if (e.animationName === "mandje-hup") delete e.currentTarget.dataset.hup;
  },
};
