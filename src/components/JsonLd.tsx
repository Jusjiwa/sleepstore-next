import { jsonLdTekst, type JsonLd as Blok } from "@/lib/seo";

/** Gestructureerde data voor Google, in de HTML van de server. Alleen blokken uit @/lib/seo; nooit sterren of recensies. */
export const JsonLd = ({ blokken }: { blokken: (Blok | null)[] }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdTekst(...blokken) }} />;
