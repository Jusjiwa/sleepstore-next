// Waar de klant binnenkwam, voor de herkomst van de bestelling in WooCommerce (docs/contracts/core.md,
// _wc_order_attribution_session_entry). Net als op de december site alleen het adres van de pagina: nooit wat er achter
// het vraagteken staat, want daar kan een sleutel of een klikcode in zitten. Blijft in dit tabblad.
import { magMeten } from "./meten";

const SLEUTEL = "ss_binnenkomst_v1";

/** Onthoudt de eerste pagina van dit bezoek. Mijn account en de betaalpagina's tellen niet mee. */
export function onthoudBinnenkomst() {
  try {
    if (magMeten(location.pathname, "") && !sessionStorage.getItem(SLEUTEL)) sessionStorage.setItem(SLEUTEL, (location.origin + location.pathname).slice(0, 300));
  } catch {
    /* opslag geblokkeerd: dan geldt het adres van de site */
  }
}

export function binnenkomst(): string {
  try {
    return sessionStorage.getItem(SLEUTEL) ?? location.origin;
  } catch {
    return location.origin;
  }
}
