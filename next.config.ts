import os from "node:os";
import path from "node:path";
import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

function detectLocalLanOrigins(): string[] {
  const ips = new Set<string>([
    "localhost",
    "127.0.0.1",
    "192.168.*.*",
    "10.*.*.*",
    "172.16.*.*",
    "172.17.*.*",
    "172.18.*.*",
    "172.19.*.*",
    "172.20.*.*",
    "172.21.*.*",
    "172.22.*.*",
    "172.23.*.*",
    "172.24.*.*",
    "172.25.*.*",
    "172.26.*.*",
    "172.27.*.*",
    "172.28.*.*",
    "172.29.*.*",
    "172.30.*.*",
    "172.31.*.*",
  ]);

  try {
    const interfaces = os.networkInterfaces();
    for (const entries of Object.values(interfaces)) {
      if (!entries) continue;
      for (const info of entries) {
        if (info.family === "IPv4" && !info.internal && info.address) {
          ips.add(info.address);
        }
      }
    }
  } catch {
    // Ignore in environments without network interface access
  }

  if (process.env.DEV_LAN_ORIGIN) {
    ips.add(process.env.DEV_LAN_ORIGIN);
  }

  return Array.from(ips);
}

const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://ve.dolarapi.com https://pydolarve.org https://*.supabase.co wss://*.supabase.co ws: wss: http: https:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  turbopack: {},
  compress: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  webpack(config) {
    if (process.env.NEXT_PUBLIC_DATA_MODE === "supabase") {
      const emptyProvider = path.join(process.cwd(), "lib/data/empty-provider.ts");
      config.resolve = config.resolve ?? {};
      config.resolve.alias = {
        ...(config.resolve.alias ?? {}),
        [path.join(process.cwd(), "lib/data/mock-provider")]: emptyProvider,
        [path.join(process.cwd(), "lib/data/mock-provider.ts")]: emptyProvider,
        [path.join(process.cwd(), "lib/data/offline-provider")]: emptyProvider,
        [path.join(process.cwd(), "lib/data/offline-provider.ts")]: emptyProvider,
        "@/lib/data/mock-provider": emptyProvider,
        "@/lib/data/offline-provider": emptyProvider,
      };
    }
    return config;
  },
  allowedDevOrigins: detectLocalLanOrigins(),
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), geolocation=(self), microphone=()",
          },
          { key: "X-DNS-Prefetch-Control", value: "on" },
          { key: "Content-Security-Policy", value: CSP_DIRECTIVES },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
