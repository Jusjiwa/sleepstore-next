// Elk adres in deze zone dat geen eigen pagina heeft: een echte 404 binnen de eigen zone.
import { notFound } from "next/navigation";

export const metadata = { title: "Deze pagina bestaat niet" };

export default function GeenPagina() {
  notFound();
}
