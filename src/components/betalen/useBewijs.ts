"use client";
// Het betaalbewijs versturen, vervangen en weghalen (docs/contracts/betaalbewijs.md). "Ontvangen" staat er pas als de server
// dat zegt. Gaat vervangen of weghalen mis, dan blijft het oude bewijs staan, met een melding erbij.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ApiError, PaymentAccess, PaymentProof, PaymentState, ProofUploadResponse } from "@/lib/payment";
import { BEWIJS_FOUT, bewijsFout, standVan, uploadFout, type BewijsFout, type BewijsStand } from "@/lib/view/bewijs";
import { verklein } from "./verklein";

/** Iets langer dan de server mag doen (30 seconden), plus een trage verbinding. */
const HOOGSTENS_MS = 90_000;
const WEG_MISLUKT = "Verwijderen is niet gelukt. Probeer het opnieuw.";

interface Eigen {
  id: number;
  token: string;
}
const sleutel = (a: PaymentAccess) => `ss_bewijs_v1:${a.order}:${"key" in a ? "klant" : "betaler"}`;
function leesEigen(a: PaymentAccess): Eigen | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(sleutel(a)) ?? "null") as Partial<Eigen> | null;
    return d && Number.isInteger(d.id) && typeof d.token === "string" ? (d as Eigen) : null;
  } catch {
    return null;
  }
}
function bewaarEigen(a: PaymentAccess, e: Eigen | null) {
  try {
    if (e) sessionStorage.setItem(sleutel(a), JSON.stringify(e));
    else sessionStorage.removeItem(sleutel(a));
  } catch {
    /* dan kan vervangen alleen tot de pagina sluit */
  }
}

/** XMLHttpRequest en geen fetch: alleen zo is te zien hoe ver het uploaden is. */
function stuur(form: FormData, onDeel: (deel: number) => void): Promise<ProofUploadResponse> {
  return new Promise((klaar) => {
    const mis = () => klaar({ ok: false, code: "network", message: BEWIJS_FOUT.verbinding });
    const x = new XMLHttpRequest();
    x.open("POST", "/api/betaling/bewijs");
    x.responseType = "json";
    x.timeout = HOOGSTENS_MS;
    x.upload.onprogress = (e) => e.lengthComputable && onDeel(e.loaded / e.total);
    x.onload = () => {
      const r = x.response as ProofUploadResponse | null;
      // 413 kan ook van het platform komen, zonder ons antwoord erin.
      if (r && typeof r.ok === "boolean") klaar(r);
      else if (x.status === 413) klaar({ ok: false, code: "ssc_proof_size", message: BEWIJS_FOUT.groot });
      else mis();
    };
    x.onerror = x.ontimeout = x.onabort = mis;
    x.send(form);
  });
}

export function useBewijs({ proofs, access, staat, ingelogd = false, demo }: { proofs: PaymentProof[]; access: PaymentAccess; staat: PaymentState; ingelogd?: boolean; demo: boolean }) {
  const router = useRouter();
  const eigen = useRef<Eigen | null>(null);
  const [eigenId, setEigenId] = useState<number | null>(null);
  /** Wat er in dit venster gebeurde; gaat voor op wat de pagina bij het laden wist. */
  const [nu, setNu] = useState<BewijsStand | null>(null);
  /** In de demo onthoudt de server niets: dan geldt deze lijst. */
  const [lijst, setLijst] = useState(proofs);
  const [vorig, setVorig] = useState(proofs);
  if (proofs !== vorig) {
    setVorig(proofs);
    setLijst(proofs);
  }
  const voorbeeld = useRef<string>(undefined);
  const laatste = useRef<File>(undefined);
  const bezig = useRef(false);

  const weg = () => {
    if (voorbeeld.current) URL.revokeObjectURL(voorbeeld.current);
    voorbeeld.current = undefined;
  };
  useEffect(() => {
    eigen.current = leesEigen(access);
    // sessionStorage bestaat niet op de server: pas na het laden is bekend of dit bewijs van deze browser is.
    setEigenId(eigen.current?.id ?? null);
    return () => {
      weg();
      // Next houdt deze pagina soms verborgen klaar. Komt de klant terug, dan is het voorbeeld weg en staat er "Ontvangen op …".
      setNu((n) => (n?.soort === "ontvangen" ? null : n));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- access is een nieuw object bij elke verversing, met dezelfde inhoud
  }, [access.order]);

  const { stand: volgensWinkel, id } = standVan(lijst, eigenId, ingelogd);
  const stand = nu ?? volgensWinkel;
  /** Na een fout: hangt er al een bewijs, dan blijft dat in beeld. */
  const mislukt = (fout: BewijsFout, tekst?: string) => {
    const oud = volgensWinkel.soort === "ontvangen" ? (nu?.soort === "ontvangen" ? nu : volgensWinkel) : null;
    setNu(oud ? { ...oud, melding: tekst ?? BEWIJS_FOUT[fout] } : { soort: "fout", fout, tekst });
  };

  const onBestand = async (bestand: File) => {
    if (bezig.current) return;
    bezig.current = true;
    laatste.current = bestand;
    setNu({ soort: "bezig", naam: bestand.name, deel: 0 });
    try {
      const klein = await verklein(bestand);
      const fout = bewijsFout(klein);
      if (fout) return mislukt(fout);
      const form = new FormData();
      form.set("order", String(access.order));
      if ("key" in access) form.set("key", access.key);
      else form.set("code", access.code);
      form.set("file", klein, klein.name);
      if (id !== null) {
        form.set("replaceId", String(id));
        if (eigen.current?.id === id) form.set("replaceToken", eigen.current.token);
      }
      const r = await stuur(form, (deel) => setNu({ soort: "bezig", naam: bestand.name, deel }));
      if (!r.ok) {
        const { fout: welke, tekst } = uploadFout(r.code, r.message);
        mislukt(welke, tekst);
        // Intussen betaald, gecontroleerd of verwijderd: laat zien hoe het er nu voor staat.
        if (/^ssc_proof_(gone|closed|checked|max)$/.test(r.code) && !demo) router.refresh();
        return;
      }
      eigen.current = { id: r.proof.id, token: r.token };
      bewaarEigen(access, eigen.current);
      setEigenId(r.proof.id);
      setLijst((l) => [...l.filter((p) => p.id !== id), r.proof]);
      weg();
      voorbeeld.current = URL.createObjectURL(klein);
      // Een heic kan bijna geen enkele browser laten zien: dan het tekentje.
      const kanBeeld = r.proof.pdf || klein.type !== "image/heic";
      setNu({ soort: "ontvangen", naam: bestand.name, pdf: r.proof.pdf, voorbeeld: kanBeeld ? voorbeeld.current : undefined });
      if (!demo && (r.restored || staat !== "open")) router.refresh();
    } finally {
      bezig.current = false;
    }
  };

  const onVerwijder = async () => {
    if (bezig.current || id === null) return;
    bezig.current = true;
    const r = (await fetch("/api/betaling/bewijs/verwijderen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access, proof: id, ...(eigen.current?.id === id ? { token: eigen.current.token } : {}) }),
    })
      .then((a) => a.json())
      .catch(() => null)) as { ok: true } | ApiError | null;
    bezig.current = false;
    // Al weg is ook goed.
    if (r?.ok || r?.code === "ssc_proof_gone") {
      weg();
      eigen.current = null;
      bewaarEigen(access, null);
      setEigenId(null);
      setLijst((l) => l.filter((p) => p.id !== id));
      setNu(null);
      if (!demo) router.refresh();
      return;
    }
    const oud = stand.soort === "ontvangen" ? stand : volgensWinkel;
    if (oud.soort === "ontvangen") setNu({ ...oud, melding: !r || r.code === "network" ? WEG_MISLUKT : r.message });
  };

  return {
    stand,
    onBestand,
    onFout: (fout: BewijsFout) => mislukt(fout),
    onVerwijder: id === null ? undefined : onVerwijder,
    onOpnieuw: () => laatste.current && void onBestand(laatste.current),
  };
}
