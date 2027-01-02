"use client";
// Inloggen in een pop-up, bij afrekenen en onder het betaalbewijs. Laadt pas als iemand erop drukt. Na het inloggen vraagt de
// pagina zichzelf opnieuw op; wat de klant intussen had ingevuld blijft staan.
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { stuurStap } from "../account/sessie";
import { Later } from "../ui/Later";

const laad = () => import("../account/Inloggen").then((m) => m.InlogVenster);

export function useInlogVenster(): { openInloggen: () => void; venster: ReactNode } {
  const router = useRouter();
  const [stand, setStand] = useState<{ open: boolean; wa: boolean; landen?: string[] } | null>(null);
  // Na het inloggen begint een volgende keer weer vooraan; het venster van nu houdt zijn inhoud tot het weg is.
  const [keer, setKeer] = useState(0);
  const gelukt = useRef(false);
  const zetOpen = (open: boolean) => setStand((s) => s && { ...s, open });
  const openInloggen = async () => {
    if (gelukt.current) setKeer(keer + 1);
    gelukt.current = false;
    if (stand) return zetOpen(true);
    // Welke manieren er zijn. Komt er geen antwoord, dan begint het venster gewoon met WhatsApp.
    const r = await Promise.race([stuurStap({ step: "methods" }), new Promise<null>((k) => setTimeout(() => k(null), 2000))]);
    setStand(r?.ok && r.step === "methods" ? { open: true, wa: r.wa, landen: r.countries } : { open: true, wa: true });
  };
  const venster = stand && (
    <Later
      key={keer}
      laad={laad}
      geef={{
        ...stand,
        onSluit: () => zetOpen(false),
        onStap: stuurStap,
        onKlaar: () => {
          gelukt.current = true;
          zetOpen(false);
          router.refresh();
        },
      }}
    />
  );
  return { openInloggen, venster };
}
