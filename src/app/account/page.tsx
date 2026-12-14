import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "./actions";
import { AccountShell, Loading } from "@/components/account/AccountShell";
import { LoginForm } from "@/components/account/AccountForms";
import { Heading } from "@/components/Heading";
import { ChevronRightIcon } from "@/components/Icons";
import { STATUS_TEXT, accountsAvailable, getMe, getOrders } from "@/lib/server/account";
import { formatUsd, parseUsdToCents } from "@/lib/money";

export const metadata: Metadata = { title: "Mijn account", robots: { index: false, follow: false } };

const dateText = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Paramaribo" }) : "");

async function Account() {
  const me = await getMe();
  if (!me) {
    return (
      <AccountShell title="Inloggen" intro="Bekijk je bestellingen en facturen. Bestellen kan ook zonder account.">
        {!accountsAvailable() && <p className="mb-6 rounded-xl bg-sand px-4 py-3 text-lg">Voorbeeld: inloggen werkt zodra de nieuwe site aan de winkel gekoppeld is.</p>}
        <LoginForm />
        <p className="mt-8 border-t border-line pt-6 text-center text-lg">
          Nog geen account? <Link href="/account/registreren" className="font-bold underline underline-offset-4">Maak er een aan</Link>
        </p>
      </AccountShell>
    );
  }
  const orders = await getOrders();
  return (
    <AccountShell title={`Hallo ${me.firstName}`} intro="Hier vind je je bestellingen, ook die je in de winkel deed." wide>
      <section aria-labelledby="bestellingen">
        <Heading as="h2" id="bestellingen" className="font-display text-2xl">Je bestellingen</Heading>
        {orders.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-sand p-5 text-lg">Je hebt nog geen bestellingen. <Link href="/" className="font-bold underline underline-offset-4">Naar de winkel</Link></p>
        ) : (
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/account/bestellingen/${o.id}`} className="flex items-center gap-4 p-5 hover:bg-sand">
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold">Bestelling #{o.number}</span>
                    <span className="block text-muted">{dateText(o.date)} · {o.source === "kassa" ? "In de winkel" : "Online"}</span>
                    <span className={`mt-1 block font-semibold ${o.paid ? "text-ok" : ""}`}>{STATUS_TEXT[o.status] ?? o.status}</span>
                  </span>
                  <span className="text-lg font-bold tabular-nums">{formatUsd(parseUsdToCents(o.total) ?? 0)}</span>
                  <ChevronRightIcon className="h-5 w-5 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="mt-10 grid gap-3 sm:grid-cols-2">
        <Link href="/account/gegevens" className="btn-outline flex h-14 items-center justify-center text-lg">Mijn gegevens</Link>
        <form action={logout}>
          <button className="btn-outline flex h-14 w-full items-center justify-center text-lg">Uitloggen</button>
        </form>
      </div>
      <form action={logout} className="mt-4 text-center">
        <input type="hidden" name="everywhere" value="1" />
        <button className="text-muted underline underline-offset-4">Uitloggen op al mijn apparaten</button>
      </form>
    </AccountShell>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Account />
    </Suspense>
  );
}
