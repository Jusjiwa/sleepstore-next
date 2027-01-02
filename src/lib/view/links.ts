// Alle vaste adressen op een plek. Zo kan een adres niet op twee plekken verschillen.
export const LINKS = {
  home: "/",
  hoofdkussens: "/hoofdkussens",
  lakensets: "/lakensets",
  dekbedden: "/dekbedden",
  hoeslakens: "/hoeslakens",
  dekbedovertrekken: "/dekbedovertrekken",
  kussenslopen: "/kussenslopen",
  giftVouchers: "/gift-vouchers",
  account: "/account",
  zoeken: "/zoeken",
  // Getekend in Paper, maar nog niet in WooCommerce: dit adres bestaat nog niet.
  sierkussens: "/sierkussens",
  recensies: "/recensies",
  vragen: "/veelgestelde-vragen",
  contact: "/contact",
  voorwaarden: "/algemene-voorwaarden",
} as const;

/** Adressen zonder scherm: niet vooraf laden, anders vraagt elke bezoeker een pagina op die er niet is. */
export const NOG_TE_BOUWEN: readonly string[] = [LINKS.sierkussens];

/** false voor een adres dat nog niet bestaat; undefined laat Next zelf kiezen. De sierkussens krijgen hun pagina in ronde 3. */
export const voorladen = (href: string): false | undefined => (NOG_TE_BOUWEN.includes(href.split("#")[0]) || href.startsWith("/product/sierkussen-") ? false : undefined);
