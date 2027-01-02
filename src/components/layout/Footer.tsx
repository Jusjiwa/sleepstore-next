import Link from "next/link";
import type { ReactNode } from "react";
import { SITE, whatsappHelpUrl } from "@/config/site";
import { LINKS, voorladen } from "@/lib/view/links";
import { FOOTER_KOLOMMEN } from "@/lib/view/menu";
import { BerichtIcon, ChevronIcon, FacebookIcon, InstagramIcon, MailIcon, PhoneIcon, TikTokIcon } from "../Icons";
import { Logo } from "./Logo";

const SOCIAAL = { Facebook: FacebookIcon, Instagram: InstagramIcon, TikTok: TikTokIcon } as const;
// Op desktop staan de regels 36 uit elkaar; het tikvlak is er 44 en steekt boven en onder 4 uit.
const regel = "letter-tekst relative flex min-h-11 items-center kop:min-h-9 kop:after:absolute kop:after:inset-x-0 kop:after:-inset-y-1 muis:streep";

const Contact = ({ href, teken, children }: { href: string; teken: ReactNode; children: ReactNode }) => (
  <li>
    <a href={href} className="letter-knop relative flex min-h-11 items-center gap-4 kop:min-h-10 kop:after:absolute kop:after:inset-x-0 kop:after:-inset-y-0.5">
      <span className="text-muted">{teken}</span>
      <span className="streep">{children}</span>
    </a>
  </li>
);

/** Kolom op desktop, uitklaprij op de telefoon. De inhoud staat twee keer in de pagina; een van de twee is echt weg. */
function Kolom({ kop, children }: { kop: string; children: ReactNode }) {
  return (
    <>
      <details className="border-b border-line kop:hidden">
        <summary className="letter-knop flex h-14 items-center justify-between">
          {kop}
          <ChevronIcon className="chev size-5" />
        </summary>
        <div className="pb-4">{children}</div>
      </details>
      <div className="max-kop:hidden">
        <p className="letter-knop mb-2.5">{kop}</p>
        {children}
      </div>
    </>
  );
}

export function Footer({ logoVooraf }: { logoVooraf?: boolean }) {
  const { address } = SITE;
  return (
    <footer className="site-footer later-tekenen border-t border-line bg-sand">
      <div className="inhoud pb-8 pt-10 kop:pt-16">
        <div className="grid gap-8 kop:flex kop:justify-between kop:gap-8 vol:justify-start vol:gap-20">
          <div>
            <Logo className="h-9 w-35.75 kop:h-10.25 kop:w-40.75" vooraf={logoVooraf} />
            <p className="letter-titel mt-8">Hulp nodig?</p>
            <p className="letter-tekst mt-1 whitespace-nowrap text-muted">Onze klantenservice helpt je graag.</p>
            <ul className="mt-2">
              <Contact href={`tel:${SITE.phone.tel}`} teken={<PhoneIcon className="size-6" />}>
                {SITE.phone.display}
              </Contact>
              <Contact href={`mailto:${SITE.email}`} teken={<MailIcon className="size-6" />}>
                {SITE.email}
              </Contact>
              <Contact href={whatsappHelpUrl()} teken={<BerichtIcon className="size-6" />}>
                WhatsApp ons
              </Contact>
            </ul>
          </div>
          <div className="max-kop:border-t max-kop:border-line kop:contents">
            {FOOTER_KOLOMMEN.map(({ kop, links }) => (
              <Kolom key={kop} kop={kop}>
                <ul>
                  {links.map((l) => (
                    <li key={l.naam}>
                      <Link href={l.href} prefetch={voorladen(l.href)} className={regel}>
                        {l.naam}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Kolom>
            ))}
            <Kolom kop="Bezoek ons">
              <address className="letter-tekst grid gap-3 not-italic kop:pt-1.5">
                <a href={SITE.mapsUrl} className="muis:streep">
                  {address.line1}
                  <br />
                  {address.line2}, {address.city}
                </a>
                <p>
                  Maandag t/m zaterdag
                  <br />
                  {SITE.uren.open}
                </p>
              </address>
            </Kolom>
          </div>
        </div>
        <div className="mt-8 flex flex-col-reverse gap-6 kop:mt-16 kop:flex-row kop:items-center kop:justify-between kop:border-t kop:border-line kop:pt-8">
          {/* Op een telefoon staan deze links op regels van 20 onder elkaar. De ruimte boven de eerste en onder de tweede maakt elk vlak minstens 24 hoog zonder dat ze elkaar raken; de tekst schuift er niet van op. */}
          <p className="letter-klein font-gewoon text-muted">
            © 2027 {SITE.legalName}
            <span className="max-kop:hidden"> · </span>
            <br className="kop:hidden" />
            <Link href={LINKS.voorwaarden} prefetch={voorladen(LINKS.voorwaarden)} className="streep relative pt-1.5 after:absolute after:inset-x-0 after:-top-1.5 after:-bottom-3">
              Algemene voorwaarden
            </Link>{" "}
            zijn van toepassing.
            <span className="max-kop:hidden"> · </span>
            <br className="kop:hidden" />
            <Link href={LINKS.privacy} prefetch={voorladen(LINKS.privacy)} className="streep relative pb-1.5 after:absolute after:inset-x-0 after:-top-3 after:-bottom-1.5">
              Privacybeleid
            </Link>
          </p>
          <ul className="-ml-2.5 flex kop:-mr-2.5">
            {SITE.socials.map((s) => {
              const Teken = SOCIAAL[s.name];
              return (
                <li key={s.name}>
                  <a href={s.url} aria-label={s.name} className="grid size-11 place-items-center focus-visible:rounded-full">
                    <Teken className="size-6" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </footer>
  );
}
