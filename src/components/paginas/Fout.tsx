"use client";
// Vangnet als een pagina onverwacht stukloopt. De kop en de voet van de zone blijven staan.
import { Heading } from "../Heading";
import { Knop } from "../ui/Knop";

export default function Fout({ retry, reset }: { retry: () => void; reset: () => void }) {
  return (
    <div role="alert" className="inhoud sectie">
      <Heading as="h1" className="letter-sectie">
        Er ging iets mis
      </Heading>
      {/* Zonder verbinding valt er niets opnieuw op te halen; dan alleen opnieuw tekenen met wat er al is. */}
      <Knop onClick={() => (navigator.onLine ? retry() : reset())} className="mt-6 max-md:w-full">
        Opnieuw proberen
      </Knop>
    </div>
  );
}
