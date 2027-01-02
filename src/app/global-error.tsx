"use client";
// Het allerlaatste vangnet: ook de kop, de voet of het kader zelf liep stuk. Next zet dit in een eigen document, zonder globals.css en
// zonder onze letters. Daarom staan de kleuren hier uitgeschreven (ink, paper en action), en zo klein mogelijk. Geen meetscripts.
import { Heading } from "@/components/Heading";

export default function AllesFout({ retry, reset }: { retry: () => void; reset: () => void }) {
  return (
    <html lang="nl">
      <title>Er ging iets mis | SleepStore</title>
      <meta name="robots" content="noindex" />
      <body style={{ margin: 0, padding: "3rem 1rem", background: "#ffffff", color: "#1f1c18", font: "1rem/1.5 system-ui, sans-serif", textAlign: "center" }}>
        <Heading as="h1" style={{ margin: "0 0 1.5rem", font: "400 2rem/1.25 Georgia, serif" }}>
          Er ging iets mis
        </Heading>
        <button type="button" onClick={() => (navigator.onLine ? retry() : reset())} style={{ minHeight: "3rem", padding: "0 1.5rem", border: 0, borderRadius: "9999px", background: "#ffd200", color: "#1f1c18", font: "inherit", fontWeight: 700, cursor: "pointer" }}>
          Opnieuw proberen
        </button>
      </body>
    </html>
  );
}
