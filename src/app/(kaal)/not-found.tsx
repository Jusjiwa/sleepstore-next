// Zelfde melding als in de winkel, zonder zoekveld en zonder weg naar de winkel: hier hoort geen menu.
import type { Metadata } from "next";
import { Heading } from "@/components/Heading";

export const metadata: Metadata = { title: "Deze pagina bestaat niet" };

export default function NietGevonden() {
  return (
    <div className="inhoud sectie text-center">
      <Heading as="h1" className="letter-sectie">
        Deze pagina bestaat niet
      </Heading>
    </div>
  );
}
