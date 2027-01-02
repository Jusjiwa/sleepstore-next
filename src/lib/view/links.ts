// Alle vaste adressen op een plek. Zo kan een adres niet op twee plekken verschillen.
export const LINKS = {
  home: "/",
  hoofdkussens: "/hoofdkussens",
  lakensets: "/lakensets",
  dekbedden: "/dekbedden",
  hoeslakens: "/hoeslakens",
  dekbedovertrekken: "/dekbedovertrekken",
  kussenslopen: "/kussenslopen",
  // Geen categoriepagina: menu en footer gaan direct naar het product (Paper, Notitie Gift vouchers).
  giftVouchers: "/product/gift-vouchers",
  account: "/account",
  zoeken: "/zoeken",
  // Nog niet in WooCommerce: deze pagina is er alleen in de demo en op een preview.
  sierkussens: "/sierkussens",
  recensies: "/recensies",
  vragen: "/veelgestelde-vragen",
  contact: "/contact",
  voorwaarden: "/algemene-voorwaarden",
  privacy: "/privacybeleid",
} as const;

/** Next kiest zelf wat hij vooraf laadt, behalve Mijn account: dat is een andere zone, dus daar laadt de pagina toch opnieuw. */
export const voorladen = (href: string): false | undefined => (href.startsWith(LINKS.account) ? false : undefined);
