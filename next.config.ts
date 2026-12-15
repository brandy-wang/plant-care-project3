import type { NextConfig } from "next";

// OWASP A05: no framing (one-tap actions can't be clickjacked), no MIME sniffing, no full URLs to other sites.
// A full Content-Security-Policy is left out until it is tested against Clerk's scripts and frames.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // PGlite loads its WebAssembly and data files from its own package folder; bundling breaks those paths.
  serverExternalPackages: ["@electric-sql/pglite"],
  partialPrefetching: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
