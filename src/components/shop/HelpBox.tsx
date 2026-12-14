// Hulpblok onder de bestelknop, zoals op december: gezicht van de klantenservice en een WhatsApp knop.
import { whatsappHelpUrl } from "@/config/site";
import { Heading } from "@/components/Heading";
import { WHATSAPP_GREEN, WhatsAppIcon } from "../Icons";
import { SPEECH_BUBBLE, SupportPhoto } from "../Support";

export function HelpBox({ topic }: { topic: string }) {
  return (
    <aside aria-labelledby="hulp" className="@container rounded-2xl bg-selected-tint p-5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-4 @[23rem]:gap-x-4 @[44rem]:grid-cols-[auto_minmax(0,1fr)_auto] @[44rem]:gap-x-5">
        <div className="col-span-2 min-w-0 @[23rem]:col-span-1 @[23rem]:col-start-2 @[23rem]:row-start-1">
          <Heading as="h2" id="hulp" lines={["Kom je er niet helemaal uit?"]} className="text-xl" />
          <p className="mt-1 whitespace-nowrap text-[min(1rem,calc(100cqi/18.4))]">Geen zorgen, we helpen je graag verder.</p>
        </div>
        <SupportPhoto className="col-start-1 row-start-2 h-12 w-12 @[23rem]:row-start-1 @[23rem]:h-14 @[23rem]:w-14" />
        <a
          href={whatsappHelpUrl(topic)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${SPEECH_BUBBLE} col-start-2 row-start-2 flex h-12 items-center justify-center gap-2 bg-paper px-5 font-semibold whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-(--ease-out-expo) hover:bg-ink hover:text-white motion-safe:active:scale-[0.97] @[23rem]:col-span-2 @[23rem]:col-start-1 @[23rem]:rounded-full @[23rem]:before:hidden @[30rem]:justify-self-start @[44rem]:col-span-1 @[44rem]:col-start-3 @[44rem]:row-start-1 @[44rem]:px-6`}
        >
          <WhatsAppIcon className={`h-5 w-5 ${WHATSAPP_GREEN}`} />
          <span>
            Stuur bericht<span className="sr-only @[21rem]:not-sr-only"> via WhatsApp</span>
          </span>
        </a>
      </div>
    </aside>
  );
}
