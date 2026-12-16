import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { database } from "../db";
import { key } from "../db/config";
import { user, session, account, verification } from "../db/schema";
export const origin = process.env.RELAY_ORIGIN ?? "http://127.0.0.1:3000";
export const trusted = [origin, origin.replace("127.0.0.1", "localhost")];
export function sameOrigin(request: Request) {
  const from = request.headers.get("origin");
  return (
    !!from &&
    trusted.includes(from) &&
    new URL(from).host === request.headers.get("host") &&
    request.headers.get("content-type")?.split(";")[0] === "application/json"
  );
}
function create() {
  return betterAuth({
    baseURL: origin,
    trustedOrigins: trusted,
    secret: key("auth-" + (process.env.RELAY_TARGET ?? "dev")),
    database: drizzleAdapter(database(), {
      provider: "pg",
      schema: { user, session, account, verification },
      transaction: true,
    }),
    emailAndPassword: { enabled: true, minPasswordLength: 10, maxPasswordLength: 128 },
    session: { expiresIn: 604800, cookieCache: { enabled: false } },
    advanced: {
      cookiePrefix: "relay-" + (process.env.RELAY_TARGET ?? "dev"),
      useSecureCookies: origin.startsWith("https:"),
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },
    logger: { disabled: true },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        "/sign-up/email": { window: 60, max: 20 },
        "/sign-in/email": { window: 60, max: 20 },
      },
    },
  });
}
let singleton: ReturnType<typeof create> | undefined;
export const auth = () => (singleton ??= create());
export async function identity(headers: Headers) {
  const current = await auth().api.getSession({ headers });
  if (!current) return null;
  return { uid: current.user.id, sid: current.session.id };
}
