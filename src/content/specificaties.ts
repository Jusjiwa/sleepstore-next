// Feiten over producten die op meer dan één plek staan of die de winkel zelf niet geeft.

/**
 * Tot welke matrashoogte het hoeslaken van de Bamboekatoen lakenset past, in cm. De enige plek: elke tekst, vraag en specificatie leest
 * dit getal. Bron van 40: Paper en de goedgekeurde vragen. LET OP: WooCommerce noemt bij dezelfde drie sets "30 cm hoekhoogte".
 * Welke klopt beslist de eigenaar; dan is deze regel het enige wat verandert.
 */
export const LAKENSET_MATRASHOOGTE: number = 40;

/**
 * Specificaties voor een product waarvan de winkel ze niet heeft. Bron: dezelfde feiten staan in de goedgekeurde vragen bij dit product
 * (productvragen.ts, uit het SEO document). Komt zo'n regel daar te vervallen, haal hem dan ook hier weg.
 */
export const EIGEN_SPECIFICATIES: Record<string, [string, string][]> = {
  "cryotex-cooling-dekbed": [["Merk", "Dutch Caribbean Bedding"], ["Buitenkant", "CryoTex© aan beide kanten"], ["Vulling", "Licht, met een mix van silk"], ["Overtrek", "Niet nodig"]],
  "bamboekatoen-lakenset": [["Merk", "Dutch Caribbean Bedding"], ["Materiaal", "60% bamboe viscose en 40% katoen, in satijn geweven"], ["In de set", "Hoeslaken, bovenlaken en 2 kussenslopen van 50 × 70 cm"], ["Matrashoogte", `Tot ${LAKENSET_MATRASHOOGTE} cm`]],
};
