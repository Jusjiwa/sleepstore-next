// Het hoofdmenu: een scherm dat van onder naar boven schuift, met heel grote categorieën. Server-HTML zonder eigen
// JavaScript: openen doet MenuButton, sluiten het ronde kruisje (form method="dialog") of de Escape-toets.
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/config/structure";
import { SITE, whatsappHelpUrl } from "@/config/site";
import { categoryImages } from "@/lib/catalog/category-image";
import { ChevronRightIcon, CloseIcon, UserIcon, WhatsAppIcon, WHATSAPP_GREEN } from "../Icons";
import { ACCOUNTS_ENABLED } from "@/lib/flags";
import { MENU_ID } from "./MenuButton";

export async function SiteMenu() {
  const images = await categoryImages();
  return (
    <dialog id={MENU_ID} className="menu" aria-label="Menu">
      <div className="shell flex h-16 shrink-0 items-center justify-between lg:h-[4.5rem]">
        <p className="font-display text-xl">Menu</p>
        <form method="dialog">
          <button aria-label="Menu sluiten" className="grid h-12 w-12 place-items-center rounded-full border border-edge transition-colors hover:border-ink active:scale-95">
            <CloseIcon className="h-6 w-6" />
          </button>
        </form>
      </div>
      <div className="scrollbar-soft min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="shell grid gap-x-16 pb-10 lg:grid-cols-[1fr_22rem]">
          <nav aria-label="Categorieën">
            <ul>
              {CATEGORIES.map((c, i) => (
                <li key={c.slug} className="menu-item border-b border-line" style={{ "--i": i } as React.CSSProperties}>
                  <Link href={`/${c.slug}`} className="group flex min-h-20 items-center gap-3 py-3 sm:min-h-24 sm:gap-6">
                    <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-sand sm:h-16 sm:w-16">
                      {images[c.slug] && <Image src={images[c.slug]!.src} alt="" fill sizes="64px" className="object-cover" />}
                    </span>
                    <span className="min-w-0 flex-1 font-display text-[min(2.125rem,7vw)] leading-[1.05] sm:text-5xl lg:text-6xl">{c.title}</span>
                    <ChevronRightIcon className="h-6 w-6 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                  {c.types && (
                    <ul className="-mt-1 flex flex-wrap gap-2 pb-4 sm:pl-22">
                      {c.types.map((t) => (
                        <li key={t.slug}>
                          <Link href={`/${c.slug}/${t.slug}`} className="flex h-11 items-center rounded-full border border-edge px-4 text-lg hover:border-ink">
                            {t.title.replace(/ hoeslakens$/, "")}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <aside className="menu-item mt-8 grid content-start gap-3 lg:mt-4" style={{ "--i": CATEGORIES.length } as React.CSSProperties}>
            {ACCOUNTS_ENABLED && (
              <Link href="/account" className="flex h-16 items-center gap-3 rounded-2xl border border-line px-5 text-lg font-semibold hover:border-ink">
                <UserIcon className="h-6 w-6" />
                Mijn account
              </Link>
            )}
            <a href={whatsappHelpUrl()} className="flex h-16 items-center gap-3 rounded-2xl border border-line px-5 text-lg font-semibold hover:border-ink">
              <WhatsAppIcon className={`h-6 w-6 ${WHATSAPP_GREEN}`} />
              Vraag het ons via WhatsApp
            </a>
            <div className="rounded-2xl bg-sand p-5 text-lg">
              <p className="font-display text-xl">Onze winkel</p>
              <p className="mt-2">
                {SITE.address.line1}
                <br />
                {SITE.address.line2}, {SITE.address.city}
              </p>
              <p className="mt-2 text-muted">{SITE.hours}</p>
            </div>
          </aside>
        </div>
      </div>
    </dialog>
  );
}
