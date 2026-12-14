// Account access is an explicit, project-bound sandbox release. A preview,
// a missing binding or an unrelated database must never start local practice.
export function releaseMode(env: Record<string, string | undefined>) {
  if (env.VEYLORA_PUBLIC_PREVIEW === "1") return "preview";
  if (!env.VERCEL && !env.VERCEL_ENV) return "development";
  if (
    env.VERCEL_ENV !== "production" ||
    env.VEYLORA_ACCOUNT_MODE?.trim() !== "sandbox" ||
    !env.SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_") ||
    !env.SUPABASE_CA_BASE64 ||
    !env.DATABASE_URL ||
    !env.SUPABASE_URL ||
    !env.APP_ORIGIN
  )
    return "preview";
  try {
    const db = new URL(env.DATABASE_URL);
    const ref = /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(
      env.SUPABASE_URL.trim(),
    )?.[1];
    const origin = new URL(env.APP_ORIGIN);
    if (
      ref &&
      origin.protocol === "https:" &&
      origin.origin === env.APP_ORIGIN.trim() &&
      origin.hostname === env.VERCEL_PROJECT_PRODUCTION_URL &&
      db.protocol === "postgresql:" &&
      db.username === "vc_app." + ref &&
      db.password &&
      db.hostname.endsWith(".pooler.supabase.com") &&
      db.port === "6543" &&
      db.pathname === "/postgres" &&
      !db.search &&
      !db.hash
    )
      return "sandbox";
  } catch {
    /* An incomplete deployment stays read-only. */
  }
  return "preview";
}
const mode = releaseMode(process.env);
export const publicPreview = mode === "preview";
export const hostedSandbox = mode === "sandbox";
export const published = mode !== "development";

const hostedDomain =
  process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
export const siteOrigin =
  process.env.APP_ORIGIN?.trim() ||
  (hostedDomain ? "https://" + hostedDomain : "http://127.0.0.1:3000");
