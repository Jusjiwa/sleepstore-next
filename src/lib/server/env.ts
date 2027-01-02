// Serverconfiguratie, één keer uit process.env gelezen. Geheimen blijven server side en worden nooit gelogd.
type Source = Record<string, string | undefined>;

export function readEnv(src: Source = process.env) {
  const s = (k: string) => (src[k] ?? "").trim();
  const demoShipping = Number(s("DEMO_SHIPPING_USD_CENTS") || "1000");
  return {
    demoMode: s("DEMO_MODE") !== "false",
    liveCheckoutEnabled: s("LIVE_CHECKOUT_ENABLED") === "true",
    woo: {
      url: s("WOOCOMMERCE_URL").replace(/\/+$/, ""),
      key: s("WOOCOMMERCE_CONSUMER_KEY"),
      secret: s("WOOCOMMERCE_CONSUMER_SECRET"),
      webhookSecret: s("WOOCOMMERCE_WEBHOOK_SECRET"),
      shippingZoneId: s("WOO_SHIPPING_ZONE_ID"),
      shippingInstanceId: s("WOO_SHIPPING_METHOD_INSTANCE_ID"),
    },
    /** SleepStore Core (WordPress plugin): accounts en idempotente orders. */
    core: {
      secret: s("SLEEPSTORE_CORE_SECRET"),
    },
    /** Ondertekent de sessiecookie van Mijn account. Minstens 32 tekens. */
    sessionSecret: s("SESSION_SECRET"),
    demoShippingCents: Number.isSafeInteger(demoShipping) && demoShipping >= 0 ? demoShipping : 1000,
  };
}
export type ServerEnv = ReturnType<typeof readEnv>;

let cached: ServerEnv | undefined;
export const getEnv = (): ServerEnv => (cached ??= readEnv());
export const resetEnv = () => void (cached = undefined);

export const wooConfigured = (env: ServerEnv = getEnv()) => /^https:\/\//.test(env.woo.url) && !!env.woo.key && !!env.woo.secret;
/** Werkt inloggen, betalen en de rest van SleepStore Core? In de demo altijd: daar antwoordt demo-core.ts en gaat er niets naar een winkel. */
export const coreConfigured = (env: ServerEnv = getEnv()) => env.demoMode || (wooConfigured(env) && env.core.secret.length >= 32 && env.sessionSecret.length >= 32);

/** Ondertekent de sessie. De demo heeft een eigen, openbare sleutel: een sessie uit de demo is op de echte site dus nooit geldig, en andersom. */
export const sessionSecret = (env: ServerEnv = getEnv()) => (env.demoMode ? "demo-sessie-zonder-echte-klanten-2027" : env.sessionSecret);
