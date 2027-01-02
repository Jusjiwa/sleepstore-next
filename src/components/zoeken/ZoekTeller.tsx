"use client";
import { useEffect } from "react";
import { telZoekopdracht } from "@/lib/view/zoeklog";

/** Telt de zoekopdracht van de pagina met resultaten. */
export function ZoekTeller({ vraag, resultaten }: { vraag: string; resultaten: number }) {
  useEffect(() => telZoekopdracht(vraag, resultaten), [vraag, resultaten]);
  return null;
}
