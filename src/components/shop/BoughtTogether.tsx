"use client";
// "Vaak samen gekocht": een paar producten die bij dit product passen, onder het koopgedeelte. Een product zonder
// keuzes gaat met de plusknop direct in de winkelmand; heeft het maten of kleuren, dan gaat de klant naar de pagina.
import Image from "next/image";
import Link from "next/link";
import { cart } from "@/lib/cart-store";
import { formatSrd, formatUsd, usdCentsToSrd } from "@/lib/money";
import { ChevronRightIcon, PlusIcon } from "../Icons";
import { Heading } from "../Heading";

export interface TogetherItem {
  productId: number;
  name: string;
  image: string | null;
  priceCents: number;
  /** true als er varianten met een andere prijs zijn ("Vanaf"). */
  from: boolean;
  href: string;
  /** true als het product geen keuzes heeft en dus direct in de winkelmand kan. */
  direct: boolean;
}

export function BoughtTogether({ items }: { items: TogetherItem[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="samen">
      <Heading as="h2" id="samen" className="text-2xl">Vaak samen gekocht</Heading>
      <ul className="mt-3 grid gap-2.5">
        {items.map((item) => (
          <li key={item.productId} className="flex items-center gap-4 rounded-xl border border-line p-2.5 pr-3">
            <Link href={item.href} aria-hidden="true" tabIndex={-1} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-sand">
              {item.image && <Image src={item.image} alt="" fill sizes="64px" className="object-cover" />}
            </Link>
            <Link href={item.href} className="min-w-0 flex-1 leading-snug">
              <span className="block font-bold">{item.name}</span>
              <span className="text-muted tabular-nums">
                {item.from && "Vanaf "}
                {formatUsd(item.priceCents)} of {formatSrd(usdCentsToSrd(item.priceCents))}
              </span>
            </Link>
            {item.direct ? (
              <button
                type="button"
                aria-label={`${item.name} in winkelmand`}
                onClick={() => cart.add([{ productId: item.productId, variationId: 0, qty: 1, name: item.name, variant: "", image: item.image, priceCents: item.priceCents, href: item.href }])}
                className="btn-cta grid h-11 w-11 shrink-0 place-items-center rounded-full"
              >
                <PlusIcon className="h-5 w-5" />
              </button>
            ) : (
              <Link href={item.href} aria-label={`Bekijk ${item.name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-edge hover:border-ink">
                <ChevronRightIcon className="h-5 w-5" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
