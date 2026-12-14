"use client";
// Kop die terugkomt bij omhoog scrollen (keuze van de eigenaar, 27 en 28 november 2026).
// - Omlaag scrollen vanaf de top: de kop scrolt gewoon met de pagina mee weg, hij plakt nergens.
// - Pas als zijn eigen plek helemaal uit beeld is én je omhoog scrolt, schuift hij van boven in beeld (pinned).
// - Weer omlaag: hij schuift weg (hidden). Terug bij zijn eigen plek bovenaan: weer gewoon in de pagina (static).
// Geen React state per scroll: alleen een data-attribuut, de CSS doet de rest.
import { useEffect, useRef, type ReactNode } from "react";

/** Pixels die je in één richting moet scrollen voordat de kop wisselt; voorkomt flikkeren bij kleine bewegingen. */
const SLACK = 8;

type State = "static" | "pinned" | "hidden";

export function StickyHeader({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last = window.scrollY;
    const set = (state: State) => {
      if (el.dataset.state !== state) el.dataset.state = state;
    };

    const onScroll = () => {
      // Begrensd: het terugveren van iOS boven en onder aan de pagina telt niet als scrollen.
      const y = Math.min(Math.max(window.scrollY, 0), document.documentElement.scrollHeight - window.innerHeight);
      // Eigen plek van de kop: direct onder de balken erboven (die scrollen altijd gewoon weg).
      const above = el.previousElementSibling;
      const home = above ? above.getBoundingClientRect().bottom + window.scrollY : 0;
      const gone = y > home + el.offsetHeight; // eigen plek helemaal boven het scherm
      const state = el.dataset.state as State;

      // Terug bij zijn eigen plek: gewoon in de pagina. Geen sprong: vastgezet bovenaan of op zijn plek is hier hetzelfde.
      if (y <= home) {
        set("static");
        last = y;
        return;
      }
      const dy = y - last;
      if (Math.abs(dy) < SLACK) return;
      last = y;

      if (dy < 0) {
        // Omhoog: alleen terughalen als zijn eigen plek uit beeld is; anders komt hij vanzelf mee terug.
        if (gone) set("pinned");
        else if (state === "hidden") set("static");
      } else if (state === "pinned") {
        // Omlaag terwijl hij vastzit: wegschuiven. Zit zijn eigen plek nog (deels) in beeld, dan terug in de pagina.
        set(gone ? "hidden" : "static");
      }
    };
    // Met het toetsenbord naar de kop tabben laat hem altijd zien.
    const onFocus = () => {
      if (el.dataset.state === "hidden") set("pinned");
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("focusin", onFocus);
    return () => {
      window.removeEventListener("scroll", onScroll);
      el.removeEventListener("focusin", onFocus);
    };
  }, []);

  return (
    <header
      ref={ref}
      data-state="static"
      // static: gewoon in de pagina. pinned: vast bovenaan, schuift in 250 ms van boven in beeld (header-in).
      // hidden: vast bovenaan maar 100% omhoog geschoven, in 200 ms (weggaan korter dan komen). Sterke ease-out.
      // Minder beweging: geen schuiven, de kop is er direct of direct weg.
      className="relative z-30 border-b border-line bg-paper data-[state=hidden]:sticky data-[state=hidden]:top-0 data-[state=hidden]:-translate-y-full data-[state=hidden]:transition-[translate] data-[state=hidden]:duration-200 data-[state=hidden]:ease-(--ease-out-expo) data-[state=pinned]:sticky data-[state=pinned]:top-0 data-[state=pinned]:motion-safe:animate-[header-in_250ms_var(--ease-out-expo)] motion-reduce:transition-none"
    >
      {children}
    </header>
  );
}
