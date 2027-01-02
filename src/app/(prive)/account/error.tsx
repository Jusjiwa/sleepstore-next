"use client";

import { AccountShell } from "@/components/account/AccountShell";

/** De winkel antwoordt even niet. De klant blijft ingelogd en kan het opnieuw proberen. */
export default function AccountError({ retry }: { retry: () => void }) {
  return (
    <AccountShell title="Even geen verbinding" intro="We kunnen je gegevens nu niet ophalen. Probeer het over een minuut opnieuw. Je bent niet uitgelogd.">
      <button onClick={retry} className="btn-outline flex h-14 w-full items-center justify-center text-lg">Probeer opnieuw</button>
    </AccountShell>
  );
}
