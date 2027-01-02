"use client";
// Inloggen in een pop-up: bij afrekenen, onder het betaalbewijs en achter het poppetje in de kop. Het venster gaat bij de tik meteen
// open; welke manieren er zijn komt daarna. Na het inloggen gaat het weg en vraagt de pagina zichzelf opnieuw op; wat de klant intussen had ingevuld
// blijft staan. Met klaar blijft het open en staat dat erin.
import { useRouter } from "next/navigation";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { haalVooraf } from "@/lib/vooraf";
import type { InlogVenster } from "../account/Inloggen";
import { stuurStap } from "../account/sessie";
import { Later } from "../ui/Later";

export const laadInloggen = () => import("../account/Inloggen").then((m) => m.InlogVenster);
/** Voor op de knop: alvast ophalen zodra iemand hem nadert. */
const vooraf = () => haalVooraf(laadInloggen);

export function useInlogVenster(klaar?: ComponentProps<typeof InlogVenster>["klaar"]): { openInloggen: () => void; vooraf: () => void; venster: ReactNode } {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Geen antwoord: dan begint het venster gewoon met WhatsApp.
  const [wegen, setWegen] = useState<{ wa?: boolean; landen?: string[] }>({});
  // Na het inloggen begint een volgende keer weer vooraan; het venster van nu houdt zijn inhoud tot het weg is.
  const [keer, setKeer] = useState(0);
  const gelukt = useRef(false);
  const sluit = () => setOpen(false);

  const openInloggen = () => {
    if (gelukt.current) setKeer(keer + 1);
    gelukt.current = false;
    setOpen(true);
    void stuurStap({ step: "methods" }).then((r) => r.ok && r.step === "methods" && setWegen({ wa: r.wa, landen: r.countries }));
  };
  const onKlaar = () => {
    gelukt.current = true;
    if (klaar) return;
    sluit();
    router.refresh();
  };
  return { openInloggen, vooraf, venster: <Later key={keer} laad={laadInloggen} open={open} sluit={sluit} geef={{ ...wegen, open, onSluit: sluit, onStap: stuurStap, onKlaar, klaar }} /> };
}
