// Wat er staat zolang een pagina haar gegevens nog haalt. Zonder JavaScript komen die nooit: dan zegt deze plek hoe het wel kan.
import { SITE, whatsappHelpUrl } from "@/config/site";

/** stil: het scherm staat er al en is alleen nog niet te bedienen; dan hoort alleen een schermlezer dit. Wat zonder JavaScript niet werkt krijgt daar `alleen-met-scripts`. */
export const Wacht = ({ className = "", stil = false }: { className?: string; stil?: boolean }) => (
  <>
    <p role="status" className={stil ? "even-geduld sr-only" : `even-geduld letter-tekst text-muted ${className}`}>
      Even geduld
    </p>
    <noscript>
      {/* Mijn account verbergt de voet tot de pagina er is (account/delen.tsx); zonder JavaScript hoort hij er gewoon te staan. */}
      <style>{".even-geduld,.alleen-met-scripts{display:none}.site-footer{visibility:visible!important}"}</style>
      <p className={`letter-tekst ${className}`}>
        Kom je er niet uit? Bel{" "}
        <a href={`tel:${SITE.phone.tel}`} className="streep font-bold">
          {SITE.phone.display}
        </a>
        ,{" "}
        <a href={whatsappHelpUrl()} className="streep font-bold">
          WhatsApp ons
        </a>{" "}
        of kom langs in de winkel.
      </p>
    </noscript>
  </>
);
