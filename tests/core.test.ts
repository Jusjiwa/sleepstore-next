import { execSync } from "node:child_process";
import { describe, expect, it, vi } from "vitest";
import { core, CoreError } from "@/lib/server/core";
import { CORE_ROUTES, MODULE_ROUTES, missingRoutes } from "@/lib/server/core-routes";
import { readEnv } from "@/lib/server/env";

vi.mock("server-only", () => ({}));

const env = readEnv({ DEMO_MODE: "false", WOOCOMMERCE_URL: "https://winkel.test", SLEEPSTORE_CORE_SECRET: "x".repeat(40) });
const answer = (status: number, body: string) => core("GET", "/me", { env, fetchImpl: async () => new Response(body, { status }) }).catch((e: CoreError) => e as CoreError);
const plugin = "wordpress-plugin/sleepstore-core";

describe("SleepStore Core even weg", () => {
  // Wat WordPress zelf antwoordt als de plugin uit staat, kapot is, de sleutel niet klopt of de winkel in onderhoud is.
  it.each([
    [404, '{"code":"rest_no_route","message":"No route was found matching the URL and request method.","data":{"status":404}}'],
    [401, '{"code":"rest_forbidden","message":"Sorry, you are not allowed to do that.","data":{"status":401}}'],
    [500, '{"code":"internal_server_error","message":"<p>There has been a critical error on this website.</p>","data":{"status":500}}'],
    [503, "<html>Briefly unavailable for scheduled maintenance.</html>"],
    [200, "<html>kapot</html>"],
  ])("%i van WordPress is een storing en geen uitgelogde klant", async (status, body) => {
    const e = await answer(status, body);
    expect(e).toMatchObject({ code: "network", status: 503, message: "We konden de winkel nu niet bereiken. Probeer het zo opnieuw." });
  });
  it("geeft een antwoord van de plugin zelf gewoon door", async () => {
    expect(await answer(401, '{"code":"ssc_session","message":"Sessie verlopen.","data":{"status":401}}')).toMatchObject({ code: "ssc_session", status: 401, message: "Sessie verlopen." });
  });
});

describe("site en plugin passen bij elkaar", () => {
  const php = execSync(`cat ${plugin}/sleepstore-core.php ${plugin}/modules/*/module.php`).toString();
  const have = new Set([
    ...[...php.matchAll(/\$r\('([^']+)', '(GET|POST)'/g)].map((m) => `${m[2]} ${m[1]}`),
    ...[...php.matchAll(/SSC_Module::route\('(GET|POST)', '([^']+)'/g)].map((m) => `${m[1]} ${m[2]}`),
  ].map((r) => r.replace(/\(\?P<\w+>[^)]*\)/g, ":id")));
  it.each([...CORE_ROUTES, ...MODULE_ROUTES])("%s bestaat in de plugin", (r) => expect(have.has(r)).toBe(true));
  it("ziet welke routes een oudere plugin mist", () => {
    const index = { routes: { "/sleepstore/v1/me": { methods: ["GET", "POST"] }, "/sleepstore/v1/me/orders/(?P<id>\\d+)": { methods: ["GET"] } } };
    expect(missingRoutes(index, ["GET /me", "POST /me", "GET /me/orders/:id", "GET /rates"])).toEqual(["GET /rates"]);
  });
});
