import Image, { getImageProps } from "next/image";
import type { Beeld } from "@/lib/view/types";
import { NogNodig } from "../ui/Vragen";

const MAAT = "(min-width: 1400px) 292px, (min-width: 768px) 33vw, 228px";

/** Foto op een Cloud Dancer tegel: vierkant op de telefoon, 292 bij 366 op desktop. Zonder foto een gemarkeerd leeg vak. */
export function TegelFoto({ beeld, maat = MAAT, gedimd = false, eerst = false, children }: { beeld: Beeld | null; maat?: string; gedimd?: boolean; /** Direct in beeld: niet uitstellen. */ eerst?: boolean; children?: React.ReactNode }) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-sand md:aspect-[292/366]">
      {beeld ? <Foto beeld={beeld} maat={maat} eerst={eerst} className={gedimd ? "opacity-65" : ""} /> : <NogNodig className="absolute inset-2 md:inset-4">Foto nog nodig</NogNodig>}
      {children}
    </div>
  );
}

function Foto({ beeld, maat, eerst, className }: { beeld: Beeld; maat: string; eerst: boolean; className: string }) {
  const laden = eerst ? ({ loading: "eager", fetchPriority: "high" } as const) : {};
  const stijl = `absolute inset-0 size-full object-cover ${className}`;
  if (!beeld.vierkant) return <Image {...laden} src={beeld.src} width={beeld.breedte} height={beeld.hoogte} alt={beeld.alt} sizes={maat} draggable={false} className={stijl} />;
  const { props } = getImageProps({ src: beeld.src, width: beeld.breedte, height: beeld.hoogte, alt: beeld.alt, sizes: maat });
  const { props: vierkant } = getImageProps({ src: beeld.vierkant, width: beeld.breedte, height: beeld.breedte, alt: "", sizes: maat });
  return (
    <picture>
      <source media="(max-width: 767.98px)" srcSet={vierkant.srcSet ?? vierkant.src} sizes={maat} />
      <img {...props} {...laden} alt={beeld.alt} draggable={false} className={stijl} />
    </picture>
  );
}
