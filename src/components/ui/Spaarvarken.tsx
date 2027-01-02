"use client";
import { useId, useState } from "react";
import { SpaarvarkenIcon } from "../Icons";

/** Klein geel rondje met het varken: in de puntenbalk, de winkelmand en bij afrekenen. */
export const VarkenRondje = ({ className = "size-5" }: { className?: string }) => (
  <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-action ${className}`}>
    <SpaarvarkenIcon className="size-[60%]" />
  </span>
);

/** Het bewegende varken. Een tik zet het stil en weer aan; bij minder beweging staat het stil. */
export function Spaarvarken({ klein = false }: { /** 32 in plaats van 64 groot: naast het aantal punten in Mijn account. */ klein?: boolean }) {
  const goud = useId();
  const [stil, setStil] = useState(false);
  return (
    <button type="button" aria-pressed={stil} aria-label="Beweging stilzetten" onClick={() => setStil(!stil)} className={`pig shrink-0 focus-visible:rounded-full ${klein ? "after:absolute after:-inset-3 [zoom:0.5]" : "mx-auto"} ${stil ? "stil" : ""}`}>
      <span className="coin">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <defs>
            <linearGradient id={goud} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFE873" />
              <stop offset=".55" stopColor="#FFD200" />
              <stop offset="1" stopColor="#E8B600" />
            </linearGradient>
          </defs>
          <circle cx="10" cy="10" r="9" fill={`url(#${goud})`} stroke="#1F1C18" strokeWidth="1.6" />
          <circle cx="10" cy="10" r="6.4" fill="none" stroke="#1F1C18" strokeWidth=".8" opacity=".28" />
          <text x="10" y="13.6" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1F1C18">
            $
          </text>
        </svg>
      </span>
      <SpaarvarkenIcon className="size-8" />
    </button>
  );
}
