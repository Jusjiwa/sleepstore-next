import type { Metadata } from "next";
import Link from "next/link";
import { AccountShell } from "@/components/account/AccountShell";
import { RegisterForm } from "@/components/account/AccountForms";

export const metadata: Metadata = { title: "Account aanmaken", robots: { index: false, follow: false } };

export default function RegisterPage() {
  return (
    <AccountShell title="Account aanmaken" intro="Met een account zie je al je bestellingen en facturen op één plek." back={{ href: "/account", label: "Inloggen" }}>
      <RegisterForm />
      <p className="mt-8 border-t border-line pt-6 text-center text-lg">
        Heb je al een account? <Link href="/account" className="font-bold underline underline-offset-4">Log in</Link>
      </p>
    </AccountShell>
  );
}
