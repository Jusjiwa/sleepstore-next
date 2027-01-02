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
  // Deze schermen staan in Paper maar bestaan nog niet in de code. Ze volgen in een latere ronde.
  sierkussens: "/sierkussens",
  recensies: "/recensies",
  vragen: "/veelgestelde-vragen",
  contact: "/contact",
  voorwaarden: "/algemene-voorwaarden",
} as const;

/** Adressen zonder scherm: niet vooraf laden, anders vraagt elke bezoeker een pagina op die er niet is. */
export const NOG_TE_BOUWEN: readonly string[] = [LINKS.sierkussens, LINKS.recensies, LINKS.vragen, LINKS.contact, LINKS.voorwaarden];

/** false voor een adres dat nog niet bestaat; undefined laat Next zelf kiezen. */
export const voorladen = (href: string): false | undefined => (NOG_TE_BOUWEN.includes(href.split("#")[0]) ? false : undefined);
