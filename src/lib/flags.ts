// Publieke, niet-geheime vlaggen voor Server Components (bij de build vastgelegd).
export const IS_DEMO = process.env.DEMO_MODE !== "false";
/** Previews en demo's niet laten indexeren. */
export const ALLOW_INDEXING = !IS_DEMO && process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
/** Mijn account staat klaar in de code maar is in deze eerste versie niet zichtbaar: het heeft de WordPress plugin SleepStore Core nodig. */
export const ACCOUNTS_ENABLED = process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED === "true";

/**
 * Mag deze build meten? Alleen een echte productiebuild: nooit in de demo en nooit op een Vercel preview of lokaal,
 * ook niet als de meet-ID's daar per ongeluk zijn ingevuld. Zo komt er geen testverkeer in de live Pixel, Google
 * Analytics of Hotjar. Buiten Vercel (VERCEL_ENV leeg) telt alleen een productiebuild (NODE_ENV production) buiten de demo.
 */
export function trackingAllowed(env: { DEMO_MODE?: string; VERCEL_ENV?: string; NODE_ENV?: string }): boolean {
  if (env.DEMO_MODE !== "false") return false;
  if (env.VERCEL_ENV) return env.VERCEL_ENV === "production";
  return env.NODE_ENV === "production";
}
const ALLOWED = trackingAllowed(process.env);
/** Een Pixel ID is alleen cijfers; een meet-ID van Google Analytics 4 ziet eruit als G-ABC123XYZ. */
export const isPixelId = (id: string) => /^\d{8,20}$/.test(id);
export const isGaId = (id: string) => /^G-[A-Z0-9]{4,20}$/.test(id);
const only = (value: string | undefined, valid: (v: string) => boolean) => (ALLOWED && value && valid(value) ? value : "");
/** Leeg = uit. */
export const META_PIXEL_ID = only(process.env.NEXT_PUBLIC_META_PIXEL_ID, isPixelId);
export const GA_ID = only(process.env.NEXT_PUBLIC_GA_ID, isGaId);
export const HOTJAR_ID = only(process.env.NEXT_PUBLIC_HOTJAR_ID, (v) => /^\d{4,12}$/.test(v));
