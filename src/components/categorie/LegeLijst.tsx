import type { ReactNode } from "react";

/** Lege toestand van een raster: een zin en wat je nu kunt doen. */
export function LegeLijst({ titel, children }: { titel: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-4 rounded-xl bg-sand px-4 py-16 text-center">
      <p className="letter-titel">{titel}</p>
      {children}
    </div>
  );
}
