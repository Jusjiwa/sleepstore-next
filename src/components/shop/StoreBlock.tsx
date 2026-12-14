// Winkelblok: de winkel is voor veel klanten de reden om te vertrouwen. Adres, tijden en hulp via WhatsApp.
import { SITE, whatsappHelpUrl } from "@/config/site";
import { PinIcon, WhatsAppIcon, WHATSAPP_GREEN } from "../Icons";
import { Heading } from "@/components/Heading";

export function StoreBlock() {
  return (
    <section aria-labelledby="winkel" className="shell py-14 lg:py-20">
      <div className="grid gap-8 rounded-3xl bg-sand p-7 sm:p-10 lg:grid-cols-2 lg:p-14">
        <div>
          <Heading as="h2" id="winkel" className="font-display text-3xl leading-tight lg:text-4xl">Kom voelen in de winkel</Heading>
          <p className="mt-4 max-w-md text-lg text-muted">Twijfel je over een maat of stof? Kom langs, voel alles in het echt en neem het meteen mee.</p>
        </div>
        <div className="grid content-start gap-5 text-lg">
          <p className="flex gap-3">
            <PinIcon className="mt-1 h-5 w-5 shrink-0" />
            <span>
              {SITE.address.line1} ({SITE.address.line2}), {SITE.address.city}
              <br />
              <span className="text-muted">{SITE.hours}</span>
            </span>
          </p>
          <div className="flex flex-wrap gap-3">
            <a href={SITE.mapsUrl} className="btn-outline inline-flex h-12 items-center gap-2 px-6">Route in Google Maps</a>
            <a href={whatsappHelpUrl()} className="btn-outline inline-flex h-12 items-center gap-2 px-6">
              <WhatsAppIcon className={`h-5 w-5 ${WHATSAPP_GREEN}`} />
              Stel je vraag via WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
