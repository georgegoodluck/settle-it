import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  poweredByHeader: false,
  // The share card reads its fonts from disk, so they have to ship with that function.
  outputFileTracingIncludes: { "/a/[slug]/card": ["./assets/fonts/*.woff"] },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default config;
