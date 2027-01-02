// Zone (winkel): kop, voet, winkelmand, en als enige zone de meetscripts.
import { Suspense } from "react";
import { BASIS, Document, VENSTER } from "@/components/layout/Document";
import { Kader } from "@/components/layout/Kader";
import { Tracking } from "@/components/Tracking";
import { GA_ID, HOTJAR_ID, META_PIXEL_ID } from "@/lib/flags";

export const metadata = BASIS;
export const viewport = VENSTER;

export default function WinkelLayout({ children }: LayoutProps<"/">) {
  return (
    <Document>
      <Kader>{children}</Kader>
      {/* Rendert alleen als er iets te meten valt: in de demo en op een preview zijn alle ID's leeg. */}
      {(META_PIXEL_ID || GA_ID || HOTJAR_ID) && (
        <Suspense fallback={null}>
          <Tracking pixelId={META_PIXEL_ID} gaId={GA_ID} hotjarId={HOTJAR_ID} />
        </Suspense>
      )}
    </Document>
  );
}
