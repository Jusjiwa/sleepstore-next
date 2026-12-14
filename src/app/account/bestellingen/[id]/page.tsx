import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountShell, Loading } from "@/components/account/AccountShell";
import { STATUS_TEXT, getMe, getOrder } from "@/lib/server/account";
import { formatEur, formatSrd, formatUsd, parseUsdToCents, usdCentsToEur, usdCentsToSrd } from "@/lib/money";

export const metadata: Metadata = { title: "Bestelling", robots: { index: false, follow: false } };

async function Order({ params }: Pick<PageProps<"/account/bestellingen/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id) || !(await getMe())) redirect("/account");
  const o = await getOrder(Number(id));
  if (!o) redirect("/account");
  const total = parseUsdToCents(o.total) ?? 0;
  const open = !o.paid && (o.status === "pending" || o.status === "on-hold");
  return (
    <AccountShell title={`Bestelling #${o.number}`} intro={STATUS_TEXT[o.status] ?? o.status} back={{ href: "/account", label: "Mijn account" }}>
      {open && (
        <Link href={`/bestelling/${o.id}?key=${encodeURIComponent(o.orderKey)}`} className="btn-cta mb-6 flex h-14 items-center justify-center text-lg">Bekijk hoe je betaalt</Link>
      )}
      <ul className="divide-y divide-line rounded-2xl border border-line px-5 tabular-nums">
        {o.lines.map((l, i) => (
          <li key={i} className="flex justify-between gap-4 py-4 text-lg">
            <span>{l.qty} × {l.name}</span>
            <span className="font-bold">{formatUsd(parseUsdToCents(l.total) ?? 0)}</span>
          </li>
        ))}
        <li className="flex justify-between gap-4 py-4 text-lg">
          <span>{o.fulfilment === "delivery" ? "Bezorgen" : "Ophalen in de winkel"}</span>
          <span>{Number(o.shippingTotal) ? formatUsd(parseUsdToCents(o.shippingTotal) ?? 0) : "Gratis"}</span>
        </li>
        <li className="flex justify-between gap-4 py-4 text-xl font-bold">
          <span>Totaal</span>
          <span>{formatUsd(total, true)}</span>
        </li>
      </ul>
      <p className="mt-2 text-right text-muted">{formatSrd(usdCentsToSrd(total))} of {formatEur(usdCentsToEur(total))}</p>
      {o.hasInvoice && (
        <a href={`/api/account/factuur/${o.id}`} className="btn-outline mt-8 flex h-14 items-center justify-center text-lg">Download factuur (PDF)</a>
      )}
    </AccountShell>
  );
}

export default function OrderPage({ params }: PageProps<"/account/bestellingen/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Order params={params} />
    </Suspense>
  );
}
