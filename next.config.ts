import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/dashboard",
  agentRules: false,
  output: process.env.VERCEL ? undefined : "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  async redirects() {
    // Existing CTAs, emails and backend OAuth/checkout returns still use these
    // hosts. Keep their paths and queries while moving to the canonical mount.
    // Never redirect the vercel.app alias used by the Cloudflare Worker.
    return ["dashboard.gathos.com", "dashboard.gathos.live"].flatMap((host) => [
      {
        source: "/dashboard/:path*",
        has: [{ type: "host" as const, value: host }],
        destination: "https://gathos.com/dashboard/:path*",
        permanent: true,
        basePath: false as const,
      },
      {
        source: "/:path*",
        has: [{ type: "host" as const, value: host }],
        destination: "https://gathos.com/dashboard/:path*",
        permanent: true,
        basePath: false as const,
      },
    ]);
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://*.gathos.com",
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
        ],
      },
      { source: "/redeem/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
