// Publieke, niet-geheime vlaggen voor Server Components (bij de build vastgelegd).
export const IS_DEMO = process.env.DEMO_MODE !== "false";
/** Previews en demo's niet laten indexeren. */
export const ALLOW_INDEXING = !IS_DEMO && process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
