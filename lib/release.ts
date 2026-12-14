// A public deployment cannot activate customer accounts by inheriting credentials.
export const publicPreview =
  process.env.VEYLORA_PUBLIC_PREVIEW === "1" ||
  process.env.VERCEL_ENV === "production" ||
  (!!process.env.VERCEL && !process.env.DATABASE_URL);

const hostedDomain =
  process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
export const siteOrigin =
  process.env.APP_ORIGIN ||
  (hostedDomain ? "https://" + hostedDomain : "http://127.0.0.1:3000");
