"use client";
// Inloggen in een pop-up, bij afrekenen en onder het betaalbewijs. Laadt pas als iemand erop drukt. Na het inloggen vraagt de
// pagina zichzelf opnieuw op; wat de klant intussen had ingevuld blijft staan.
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { LoginInput, LoginResult } from "@/lib/server/login";

const InlogVenster = dynamic(() => import("../account/Inloggen").then((m) => m.InlogVenster), { ssr: false });

async function stap(input: LoginInput): Promise<LoginResult> {
  const r = await fetch("/api/account/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
  return { ...((await r.json()) as LoginResult), status: r.status } as LoginResult;
}

export function useInlogVenster(): { openInloggen: () => void; venster: ReactNode } {
  const router = useRouter();
  const [stand, setStand] = useState<{ open: boolean; wa: boolean; landen?: string[] } | null>(null);
  const zetOpen = (open: boolean) => setStand((s) => s && { ...s, open });
  const openInloggen = async () => {
    if (stand) return zetOpen(true);
    // Welke manieren er zijn. Komt er geen antwoord, dan begint het venster gewoon met WhatsApp.
    const r = await Promise.race([stap({ step: "methods" }), new Promise<null>((k) => setTimeout(() => k(null), 2000))]).catch(() => null);
    setStand(r?.ok && r.step === "methods" ? { open: true, wa: r.wa, landen: r.countries } : { open: true, wa: true });
  };
  const venster = stand && (
    <InlogVenster
      open={stand.open}
      wa={stand.wa}
      landen={stand.landen}
      onSluit={() => zetOpen(false)}
      onStap={stap}
      onKlaar={() => {
        setStand(null);
        router.refresh();
      }}
    />
  );
  return { openInloggen, venster };
}
