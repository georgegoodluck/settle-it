export function appUrl(path = "") {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = process.env.APP_URL || (host ? `https://${host}` : "http://localhost:3000");
  return base.replace(/\/$/, "") + path;
}

export const secureCookies = () =>
  process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://");
