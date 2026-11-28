import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          // Sandbox contract (DEC-014): the preview panel iframe must keep
          // working, so frame-ancestors allows space-z.ai. X-Frame-Options is
          // intentionally NOT set to DENY. Full script-src CSP is a prod TODO.
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self' https://*.space-z.ai",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
