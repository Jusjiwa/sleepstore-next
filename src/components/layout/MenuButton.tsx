"use client";
// Klein menupilletje linksboven. Het menu zelf is server-HTML (SiteMenu); dit eilandje opent het en sluit het weer
// zodra je een link kiest, zodat de pagina eronder meteen zichtbaar is.
import { useEffect } from "react";
import { MenuIcon } from "../Icons";

export const MENU_ID = "site-menu";

export function MenuButton() {
  useEffect(() => {
    const menu = document.getElementById(MENU_ID) as HTMLDialogElement | null;
    if (!menu) return;
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("a")) menu.close();
    };
    menu.addEventListener("click", onClick);
    return () => menu.removeEventListener("click", onClick);
  }, []);
  return (
    <button
      type="button"
      onClick={() => (document.getElementById(MENU_ID) as HTMLDialogElement | null)?.showModal()}
      aria-haspopup="dialog"
      aria-controls={MENU_ID}
      className="flex h-11 items-center gap-2 rounded-full border border-edge pl-3 pr-4 text-base font-semibold transition-colors hover:border-ink active:scale-[0.97]"
    >
      <MenuIcon className="h-5 w-5" />
      Menu
    </button>
  );
}
