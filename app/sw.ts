import { defaultCache } from "@serwist/next/worker";
import {
  CacheFirst,
  ExpirationPlugin,
  NetworkFirst,
  NetworkOnly,
  type PrecacheEntry,
  type RuntimeCaching,
  Serwist,
  type SerwistGlobalConfig,
} from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: WorkerGlobalScope & {
  addEventListener: (event: string, handler: (e: Event) => void) => void;
};

const customRuntimeCaching: RuntimeCaching[] =
  process.env.NODE_ENV !== "production"
    ? defaultCache
    : [
        // Never HTTP-cache Supabase Auth, PostgREST, Storage, or Edge requests;
        // IndexedDB (`briannoel-erp-v1`) is the authoritative offline data cache.
        {
          matcher: ({ url }) => url.hostname.endsWith(".supabase.co"),
          handler: new NetworkOnly(),
        },
        // Never cache Next.js server admin/auth endpoints.
        {
          matcher: ({ sameOrigin, url: { pathname } }) =>
            sameOrigin && (pathname.startsWith("/api/") || pathname.startsWith("/auth/")),
          handler: new NetworkOnly(),
        },
        // Immutable Next.js build assets: serve cache-first with 30-day retention.
        {
          matcher: ({ sameOrigin, url: { pathname } }) =>
            sameOrigin && pathname.startsWith("/_next/static/"),
          handler: new CacheFirst({
            cacheName: "next-static-immutable",
            plugins: [
              new ExpirationPlugin({
                maxEntries: 128,
                maxAgeSeconds: 30 * 24 * 60 * 60,
                maxAgeFrom: "last-used",
              }),
            ],
          }),
        },
        // App Router page navigations: prefer fresh network, fall back to cache within 3s on weak field signal.
        {
          matcher: ({ request, sameOrigin, url: { pathname } }) =>
            sameOrigin &&
            request.mode === "navigate" &&
            !pathname.startsWith("/api/") &&
            !pathname.startsWith("/auth/"),
          handler: new NetworkFirst({
            cacheName: "pages-navigation",
            networkTimeoutSeconds: 3,
            plugins: [
              new ExpirationPlugin({
                maxEntries: 32,
                maxAgeSeconds: 7 * 24 * 60 * 60,
              }),
            ],
          }),
        },
        ...defaultCache,
      ];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: customRuntimeCaching,
});

serwist.addEventListeners();
