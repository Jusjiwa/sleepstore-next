"use client";
// Koppelt het betaalscherm aan de server: welk scherm bij welke toestand hoort, het betaalbewijs, terughalen en inloggen.
// De server beslist (docs/contracts/betaalbewijs.md); hier staat alleen wat de klant daarvan ziet.
import { useState } from "react";
import { dayLabel, type Currency, type CustomerPaymentView, type PayerPaymentView, type PaymentPage, type PayerPage, type RestoreResponse } from "@/lib/payment";
import type { Bestelregel } from "@/lib/view/bestelregels";
import type { BewijsStand } from "@/lib/view/bewijs";
import { postJson } from "@/lib/verzoek";
import { useVooraf } from "@/lib/vooraf";
import { laadInloggen, useInlogVenster } from "../afrekenen/useInlogVenster";
import { BetaalpaginaAnder, BetalingOntvangen, Betaalscherm, NietTeBetalen } from "./Betaalscherm";
import { useBewijs } from "./useBewijs";

type Ok<P> = Extract<P, { status: "ok" }>;

/** Het uploadvak, of null als er niets te uploaden en niets te laten zien is. */
function uploadVan({ stand, ...doen }: ReturnType<typeof useBewijs>, view: CustomerPaymentView | PayerPaymentView) {
  const binnen = (s: BewijsStand) => s.soort === "ontvangen" || s.soort === "bezig";
  return view.canUpload || binnen(stand) ? { ...doen, nogEen: view.canUpload, whatsapp: view.whatsappUrl } : null;
}

export function BetaalPagina({ view: vanServer, access, currency, signedIn, regels }: Omit<Ok<PaymentPage>, "status" | "currency"> & { currency: Currency | null; regels: Bestelregel[] }) {
  // Na het terughalen geeft de server meteen het nieuwe scherm. Dat geldt tot de pagina zichzelf ververst.
  const [terug, setTerug] = useState<{ view: CustomerPaymentView; bij: CustomerPaymentView } | null>(null);
  const view = terug?.bij === vanServer ? terug.view : vanServer;
  const demo = view.mode === "demo";
  const bewijs = useBewijs({ proofs: view.proofs, access, staat: view.state, ingelogd: signedIn, demo });
  const { openInloggen, venster } = useInlogVenster();
  useVooraf(laadInloggen, { aan: !signedIn, ookMetMuis: true });
  const ontvangst = view.fulfilment === "delivery" ? "bezorgen" : "ophalen";
  const upload = uploadVan(bewijs, view);
  // De voorbeeldbestelling hoort bij wie er is ingelogd. Een oudere winkel zegt niet of er een account bij hoort.
  const bijAccount = demo ? signedIn : (view.account ?? signedIn);

  if (view.state === "paid") return <BetalingOntvangen nummer={view.number} ontvangst={ontvangst} demo={demo} />;

  if (view.state !== "open") {
    const haalTerug = async () => {
      const r = (await postJson("/api/betaling/terughalen", { access })
        .then((a) => a.json())
        .catch(() => null)) as RestoreResponse | null;
      if (r?.ok) {
        setTerug({ view: r.view, bij: vanServer });
        window.scrollTo({ top: 0 });
        return null;
      }
      if (!r) return "Terughalen is niet gelukt. Controleer je internet en probeer het opnieuw.";
      return r.soldOut?.length ? `Terughalen kan niet meer: ${r.soldOut.join("; ")} ${r.soldOut.length === 1 ? "is" : "zijn"} niet meer op voorraad.` : r.message;
    };
    return (
      <NietTeBetalen
        soort={view.state === "cancelled" ? "vervallen" : "uitverkocht"}
        nummer={view.number}
        op={view.soldOut}
        terughalen={view.restore?.can ? { tot: dayLabel(view.restore.until), doe: haalTerug } : null}
        stand={bewijs.stand}
        upload={upload}
        demo={demo}
      />
    );
  }

  return (
    <>
      <Betaalscherm
        nummer={view.number}
        bedragen={view.amounts}
        gegevens={view.transfer}
        beginMunt={currency}
        ontvangst={ontvangst}
        ontvangstCents={view.shippingCents}
        regels={regels}
        stand={bewijs.stand}
        upload={upload}
        betaalPad={view.payerPath}
        // Ingelogd, maar de bestelling hoort niet bij een account: dan is er niets te beloven.
        punten={signedIn && !bijAccount ? 0 : view.points}
        kortingCents={view.spent?.discountCents}
        bijAccount={bijAccount}
        onAccount={openInloggen}
        melding={view.restoring ? "Je bestelling is terug. Hij is weer actief zodra je betaalbewijs binnen is." : undefined}
        demo={demo}
      />
      {venster}
    </>
  );
}

/** De pagina voor iemand anders die betaalt. Krijgt van de server nooit iets over de klant of de producten. */
export function BetalerPagina({ view, access }: Omit<Ok<PayerPage>, "status">) {
  const bewijs = useBewijs({ proofs: view.proofs, access, staat: view.state, demo: view.mode === "demo" });
  const staat = ({ open: "open", paid: "betaald", cancelled: "vervallen", soldout: "uitverkocht" } as const)[view.state];
  return <BetaalpaginaAnder nummer={view.number} staat={staat} bedragen={view.amounts} gegevens={view.transfer} stand={bewijs.stand} upload={uploadVan(bewijs, view)} demo={view.mode === "demo"} />;
}
