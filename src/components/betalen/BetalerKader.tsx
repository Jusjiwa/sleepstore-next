// Kop en voet van de pagina voor iemand anders die betaalt: alleen het logo, en hoe je ons bereikt. Geen menu, geen mand.
import { SITE, whatsappHelpUrl } from "@/config/site";
import { Logo } from "../layout/Header";

export const BetalerKop = () => (
  <header className="border-b border-line bg-paper">
    <div className="inhoud flex h-15 items-center justify-center md:h-19.75 md:justify-start">
      <Logo className="h-7.75 w-31 md:h-10.25 md:w-40.75" eerst />
    </div>
  </header>
);

export const BetalerVoet = () => (
  <footer className="bg-sand">
    <p className="inhoud letter-tekst py-4 text-center">
      Vragen? Bel{" "}
      <a href={`tel:${SITE.phone.tel}`} className="streep inline-flex min-h-11 items-center font-bold">
        {SITE.phone.display.replace("-", " ")}
      </a>{" "}
      of{" "}
      <a href={whatsappHelpUrl()} className="streep inline-flex min-h-11 items-center font-bold">
        WhatsApp ons
      </a>
    </p>
  </footer>
);
