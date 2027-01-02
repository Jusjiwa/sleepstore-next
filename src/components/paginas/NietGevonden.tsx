// De pagina voor een adres dat niet bestaat (Paper, "Niet gevonden").
import type { Metadata } from "next";
import { Heading } from "@/components/Heading";
import { KnopLink } from "@/components/ui/Knop";
import { ZoekVeld } from "@/components/ui/ZoekVeld";

export const metadata: Metadata = { title: "Deze pagina bestaat niet", robots: { index: false, follow: true } };

export default function NietGevonden() {
  return (
    <div className="inhoud sectie md:text-center">
      <Heading as="h1" className="letter-sectie">
        Deze pagina bestaat niet
      </Heading>
      <p className="letter-tekst mt-2 text-muted">Zoek een product of ga terug naar home.</p>
      <ZoekVeld id="niet-gevonden-zoek" className="mt-6 md:mx-auto md:max-w-160" />
      <KnopLink href="/" className="mt-6 max-md:w-full">
        Naar home
      </KnopLink>
    </div>
  );
}
