// Gemeenschappelijke opbouw van de accountpagina's: smalle kolom, rustige kop.
import type { ReactNode } from "react";
import { Heading } from "@/components/Heading";
import { Breadcrumb } from "../shop/Breadcrumb";

export function AccountShell({ title, intro, back, children, wide = false }: { title: string; intro?: string; back?: { href: string; label: string }; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`shell pb-20 pt-5 lg:pt-8 ${wide ? "max-w-[960px]" : "max-w-[560px]"}`}>
      {back && <Breadcrumb items={[back, { label: title }]} />}
      <Heading as="h1" className="mt-4 font-display text-4xl lg:text-5xl">{title}</Heading>
      {intro && <p className="mt-3 text-lg text-muted">{intro}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

export const Loading = () => <p className="shell min-h-[60dvh] py-24 text-center text-lg text-muted">Even laden.</p>;
