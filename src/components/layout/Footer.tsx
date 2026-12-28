import Link from "next/link";
import { CATEGORIES } from "@/config/structure";
import { SITE } from "@/config/site";
import { FacebookIcon, InstagramIcon, MailIcon, PinIcon, TikTokIcon, WhatsAppIcon } from "../Icons";

const SOCIAL_ICON = { Facebook: FacebookIcon, Instagram: InstagramIcon, TikTok: TikTokIcon } as const;

import { ACCOUNTS_ENABLED } from "@/lib/flags";

export function Footer() {
  return (
    <footer className="site-footer mt-24 bg-sand text-lg">
      <div className="shell grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <p className="font-display text-2xl">SleepStore</p>
          <p className="mt-3 flex gap-2">
            <PinIcon className="mt-1 h-5 w-5" />
            <a href={SITE.mapsUrl} className="underline-offset-4 hover:underline">
              {SITE.address.line1}, {SITE.address.line2}, {SITE.address.city}
            </a>
          </p>
          <p className="mt-2 text-muted">{SITE.hours}</p>
        </div>
        <nav aria-label="Winkel">
          <p className="font-bold">Winkel</p>
          <ul className="mt-2 grid gap-1">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link href={`/${c.slug}`} className="inline-flex min-h-11 items-center hover:underline">
                  {c.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="font-bold">Contact</p>
          <ul className="mt-2 grid gap-1">
            <li>
              <a href={SITE.whatsapp.url} className="inline-flex min-h-11 items-center gap-2 hover:underline">
                <WhatsAppIcon className="h-5 w-5" /> WhatsApp {SITE.whatsapp.display}
              </a>
            </li>
            <li>
              <a href={`mailto:${SITE.email}`} className="inline-flex min-h-11 items-center gap-2 hover:underline">
                <MailIcon className="h-5 w-5" /> {SITE.email}
              </a>
            </li>
            {ACCOUNTS_ENABLED && (
              <li>
                <Link href="/account" className="inline-flex min-h-11 items-center hover:underline">
                  Mijn account
                </Link>
              </li>
            )}
          </ul>
          <ul className="mt-4 flex gap-2">
            {SITE.socials.map((s) => {
              const Icon = SOCIAL_ICON[s.name];
              return (
                <li key={s.name}>
                  <a href={s.url} aria-label={s.name} className="grid h-11 w-11 place-items-center rounded-full bg-paper hover:bg-ink hover:text-paper">
                    <Icon className="h-5 w-5" />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p className="shell border-t border-line py-6 text-base text-muted">
        © {SITE.legalName} · Prijzen in USD, omgerekend naar SRD en EUR · Betalen via bankoverschrijving of in de winkel
      </p>
    </footer>
  );
}
