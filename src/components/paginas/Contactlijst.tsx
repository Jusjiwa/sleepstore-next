// De manieren om ons te bereiken (Paper, "Contact" en de vragenpagina). Server onderdeel.
import type { Contactrij } from "@/lib/view/contact";
import { BerichtIcon, ClockIcon, MailIcon, PhoneIcon, PinIcon } from "../Icons";

const ICOON = { phone: PhoneIcon, "message-circle": BerichtIcon, mail: MailIcon, "map-pin": PinIcon, clock: ClockIcon };

const Waarde = ({ rij, className }: { rij: Contactrij; className: string }) =>
  rij.href ? (
    <a href={rij.href} className={`streep muis:text-muted ${className}`}>
      {rij.waarde}
    </a>
  ) : (
    rij.waarde
  );

/** De contactpagina: naam en waarde in een lijst met lijnen. Op de telefoon staat de naam boven de waarde en is de hele rij de link. */
export function Contactlijst({ rijen }: { rijen: Contactrij[] }) {
  return (
    <dl className="border-t border-line">
      {rijen.map((rij) => {
        const Icoon = ICOON[rij.icoon];
        return (
          <div key={rij.naam} className="relative grid grid-cols-[24px_1fr] gap-x-4 gap-y-1 border-b border-line py-4 md:grid-cols-[24px_160px_1fr]">
            <dt className="letter-knop contents">
              <Icoon className="row-span-2 size-6 self-center text-muted md:row-span-1" />
              <span className="leading-6">{rij.naam}</span>
            </dt>
            <dd className="letter-tekst col-start-2 min-w-0 md:col-start-3">
              <Waarde rij={rij} className="after:absolute after:inset-0" />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Naast de vragen: alleen icoon en waarde. */
export function Contactregels({ rijen }: { rijen: Contactrij[] }) {
  return (
    <ul className="grid md:gap-1">
      {rijen.map((rij) => {
        const Icoon = ICOON[rij.icoon];
        return (
          <li key={rij.naam} className="letter-tekst flex min-h-11 items-center gap-3 md:min-h-10">
            <Icoon className="size-5 shrink-0 text-muted" />
            <span className="relative">
              <Waarde rij={rij} className="after:absolute after:-inset-y-2.5 after:inset-x-0" />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
