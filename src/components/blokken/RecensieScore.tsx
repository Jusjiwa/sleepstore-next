import Link from "next/link";
import { LINKS, voorladen } from "@/lib/view/links";
import { SCORE } from "@/lib/view/recensies";
import { SterIcon } from "../Icons";

/**
 * "4.9/5 ster 19 recensies en 10.000+ tevreden klanten".
 * titel: onder de titel van het recensieblok, zonder link. product: onder de productnaam, met een gewone link. regel: in de USP rij, "19 recensies" is dan een link.
 * klanten: uit bij het afrekenen. Daar staat alleen "4.9/5 ster 19 recensies", op elk scherm 16 (Paper).
 */
export function RecensieScore({ plek = "titel", klanten = true }: { plek?: "titel" | "product" | "regel" | "telefoonregel"; klanten?: boolean }) {
  const aantal = `${SCORE.aantal} recensies`;
  const uiterlijk = { product: "letter-klein md:text-knop gap-1 md:gap-1.5", titel: klanten ? "letter-klein md:text-tekst md:leading-6 gap-1 md:gap-1.5" : "text-knop gap-1 md:gap-1.5", regel: "text-knop font-medium gap-1.5", telefoonregel: "letter-klein gap-1" }[plek];
  const link = plek !== "titel";
  return (
    <p className={`flex items-center whitespace-nowrap ${uiterlijk} ${link && plek !== "product" ? "text-muted" : ""}`}>
      <b className="font-bold text-ink">{SCORE.cijfer}</b>
      <SterIcon className={plek === "regel" ? "size-4.5" : plek === "titel" ? "size-4 md:size-4.5" : "size-4"} />
      <span>
        {link ? (
          <Link href={LINKS.recensies} prefetch={voorladen(LINKS.recensies)} className={`streep relative ${plek === "product" ? "" : "font-bold"} text-ink after:absolute after:-inset-x-1 after:-inset-y-3`}>
            {aantal}
          </Link>
        ) : klanten ? (
          aantal
        ) : (
          <b className="font-bold text-ink">{aantal}</b>
        )}
        {klanten && (
          <>
            {" "}
            en <b className="font-bold text-ink">{SCORE.klanten}</b> <span className="max-[359px]:hidden">tevreden </span>klanten
          </>
        )}
      </span>
    </p>
  );
}
