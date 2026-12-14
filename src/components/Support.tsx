// Het gezicht van de klantenservice en de tekstballon die erbij hoort (overgenomen van december).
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

/** Knop als tekstballon die van de foto links ernaast komt: rond, behalve de hoek linksonder met een puntje. */
export const SPEECH_BUBBLE =
  "relative rounded-3xl rounded-bl-none before:absolute before:right-full before:bottom-0 before:h-2.5 before:w-2 before:bg-inherit before:[clip-path:polygon(100%_0,100%_100%,0_100%)]";
