import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountShell, Loading } from "@/components/account/AccountShell";
import { ResetConfirmForm, ResetRequestForm } from "@/components/account/AccountForms";

export const metadata: Metadata = { title: "Wachtwoord", robots: { index: false, follow: false } };

async function Reset({ searchParams }: Pick<PageProps<"/account/wachtwoord">, "searchParams">) {
  const { login, key } = await searchParams;
  if (typeof login === "string" && typeof key === "string") {
    return (
      <AccountShell title="Nieuw wachtwoord" back={{ href: "/account", label: "Inloggen" }}>
        <ResetConfirmForm login={login} resetKey={key} />
      </AccountShell>
    );
  }
  return (
    <AccountShell title="Wachtwoord vergeten" intro="Vul je e-mailadres in. We sturen je een link om een nieuw wachtwoord te kiezen." back={{ href: "/account", label: "Inloggen" }}>
      <ResetRequestForm />
    </AccountShell>
  );
}

export default function ResetPage({ searchParams }: PageProps<"/account/wachtwoord">) {
  return (
    <Suspense fallback={<Loading />}>
      <Reset searchParams={searchParams} />
    </Suspense>
  );
}
