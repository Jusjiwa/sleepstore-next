import { AccountKaart } from "@/components/account/AccountKader";
import { bedragTekst, datum, mutatie, puntenstand, puntenStraks, puntenTekst, staatVan, winkelcode } from "@/components/account/omzetten";
import { PuntenDeel } from "@/components/account/PuntenDeel";
import type { PuntenMutatie } from "@/components/account/Punten";
import { getMyPoints, getOrder, getOrders } from "@/lib/server/account";
import { getShopRates } from "@/lib/server/modules";
import { Accountpagina, accountMetadata, haalKlant } from "./delen";

export const metadata = accountMetadata("Mijn account");

/** Bestellingen waarvan de betaling nog niet binnen is: hun punten staan nog niet in het saldo, maar zijn wel onderweg. */
async function onbetaald() {
  const open = (await getOrders()).filter((o) => ["open", "bewijs"].includes(staatVan(o))).slice(0, 5);
  const details = await Promise.all(open.map((o) => getOrder(o.id).catch(() => null)));
  return open.map((o, i) => ({ nummer: o.number, datum: o.date, punten: puntenStraks(o, details[i]) })).filter((o) => o.punten > 0);
}

async function inhoud() {
  // De koers pas na de sessie: anders hoort hij bij het vooraf gebouwde deel en breekt een bouw zonder winkel.
  const [p, straks, koers] = await Promise.all([getMyPoints(), onbetaald(), haalKlant().then(() => getShopRates())]);
  if (!p) {
    return (
      <AccountKaart kop="Je punten">
        <p className="letter-tekst mt-4 text-muted">We kunnen je punten nu niet laten zien.</p>
      </AccountKaart>
    );
  }
  const nu = Math.floor(Date.now() / 1000);
  const regels: PuntenMutatie[] = [
    ...straks.map((o) => ({ titel: `Bestelling ${o.nummer}`, regel: `${o.datum ? `${datum(o.datum)}. ` : ""}Je betaling is nog niet binnen.`, punten: `${puntenTekst(o.punten)} onderweg` })),
    ...p.history.map((h) => mutatie(h, p, koers, nu)).filter((m) => m !== null),
  ];
  const stand = puntenstand(p, straks.reduce((som, o) => som + o.punten, 0));
  return (
    <PuntenDeel
      // Nieuwe gegevens van de server beginnen opnieuw; zonder nieuws blijft staan wat de klant net inwisselde.
      key={`${p.total}.${stand.onderweg}.${p.coupons.map((c) => c.code + c.status)}`}
      stand={{ ...stand, gebruikt: p.history.some((h) => h.type === "redeemed" || h.type === "spent"), perKeer: p.cost, korting: bedragTekst(Math.round(p.value * 100), koers) }}
      codes={p.coupons.map((c) => winkelcode(c, koers))}
      regels={regels}
    />
  );
}

export default function Pagina() {
  return <Accountpagina deel="punten" inhoud={inhoud} />;
}
