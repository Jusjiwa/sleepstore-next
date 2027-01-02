// Knoppen uit Paper ("Knoppen"): geel is bestellen of verder, wit met inktrand is de tweede keuze.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

interface Uiterlijk {
  soort?: "bestel" | "tweede";
  /** 56 hoog en volle breedte: de bestelknop op de productpagina. */
  groot?: boolean;
  /** Zo breed als de ruimte. */
  vol?: boolean;
  className?: string;
}

const KLEUR = {
  bestel: "bg-action text-ink muis:bg-action-hover active:bg-action-hover",
  tweede: "bg-paper text-ink inset-ring inset-ring-ink muis:bg-sand active:bg-sand",
};
const stijl = ({ soort = "bestel", groot, vol, className = "" }: Uiterlijk) =>
  `knop ${KLEUR[soort]} ${groot ? "min-h-14 md:min-h-14" : ""} ${groot || vol ? "w-full" : ""} disabled:cursor-not-allowed ${className}`;

type KnopProps = Uiterlijk & Omit<ComponentProps<"button">, "className"> & { bezig?: boolean };

/** bezig: de knop houdt zijn maat en kleur, zegt "Even geduld" en doet niets meer. */
export function Knop({ soort, groot, vol, className, bezig = false, disabled, type = "button", children, ...rest }: KnopProps) {
  return (
    <button {...rest} type={type} disabled={disabled || bezig} aria-busy={bezig || undefined} className={`${stijl({ soort, groot, vol, className })} ${disabled && !bezig ? "bg-sand-deep text-muted" : ""}`}>
      {bezig ? "Even geduld" : children}
    </button>
  );
}

export function KnopLink({ soort, groot, vol, className, children, ...rest }: Uiterlijk & Omit<ComponentProps<typeof Link>, "className"> & { children: ReactNode }) {
  return (
    <Link {...rest} className={stijl({ soort, groot, vol, className })}>
      {children}
    </Link>
  );
}

/** Link in lopende tekst of onder een blok: altijd onderstreept. */
export function TekstLink({ className = "", ...rest }: ComponentProps<typeof Link>) {
  return <Link {...rest} className={`streep text-ink muis:text-muted ${className}`} />;
}
