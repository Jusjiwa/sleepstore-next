"use client";
// De winkel antwoordt even niet. De klant blijft ingelogd en kan het opnieuw proberen.
import { Heading } from "@/components/Heading";
import { Knop } from "@/components/ui/Knop";

export default function AccountFout({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="inhoud sectie">
      <Heading as="h1" className="letter-sectie">
        Even geen verbinding
      </Heading>
      <p className="letter-tekst mt-2 text-muted">We kunnen je gegevens nu niet ophalen. Je bent niet uitgelogd.</p>
      <Knop onClick={() => retry()} className="mt-6 max-md:w-full">
        Probeer opnieuw
      </Knop>
    </div>
  );
}
