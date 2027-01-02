import type { ComponentProps } from "react";
import { CloseIcon } from "../Icons";

/** Rond kruisje van 48: in rust doorzichtig, met muis of ingedrukt Cloud Dancer. In een dialoog: geef formMethod="dialog". */
export function SluitKnop({ label = "Sluiten", className = "", type = "button", ...rest }: Omit<ComponentProps<"button">, "children" | "aria-label"> & { label?: string }) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      className={`grid size-12 shrink-0 place-items-center rounded-full transition-[background-color,transform] duration-(--duration-press) ease-out focus-visible:rounded-full active:scale-95 active:bg-sand muis:bg-sand ${className}`}
    >
      <CloseIcon className="size-5" />
    </button>
  );
}
