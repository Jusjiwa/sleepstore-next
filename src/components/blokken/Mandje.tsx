import type { CardProduct } from "@/lib/view/types";
import { MandKnop } from "./MandKnop";

/** Het mandje op een kaart. Alleen wat de knop nodig heeft gaat naar de browser, niet de hele kaart uit de catalogus. */
export const Mandje = ({ product: { naam, href, mandregel, maten, regel, beeld, voorraad } }: { product: CardProduct }) => <MandKnop product={{ naam, href, mandregel, maten, regel, beeld, voorraad }} />;

/** Ontwerpgegevens (sierkussens): alleen in de demo en op een preview te zien, en dan herkenbaar. */
export const OntwerpLabel = () => <span className="letter-klein absolute left-2 top-2 rounded-full bg-paper px-3 py-1 font-bold text-muted md:left-4 md:top-4">Voorbeeld</span>;
