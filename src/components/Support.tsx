// Het gezicht van de klantenservice en de foto die erbij hoort (overgenomen van december).
import Image from "next/image";
import { WHATSAPP_GREEN, WhatsAppIcon } from "./Icons";
import photo from "../../public/team/medewerker.webp";

/** Ronde foto met een witte rand, zodat het gezicht loskomt van de achtergrond. De maat geef je mee (h-12 w-12). */
export function SupportPhoto({ className = "" }: { className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-paper ring-2 ring-paper ${className}`}>
      {photo ? <Image src={photo} alt="" sizes="56px" className="h-full w-full object-cover" /> : <WhatsAppIcon className={`h-8 w-8 ${WHATSAPP_GREEN}`} />}
    </span>
  );
}
