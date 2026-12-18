import { defaultCache } from "@serwist/next/worker";
import {
  CacheFirst,
  ExpirationPlugin,
  NetworkFirst,
  NetworkOnly,
  StaleWhileRevalidate,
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
  skipWaiting: () => Promise<void>;
};

const AUTH_OR_SENSITIVE_PREFIXES = [
  "/api/",
  "/auth/",
  "/login",
  "/registro",
  "/recuperar",
];

function isAuthOrPrivatePath(pathname: string): boolean {
  return AUTH_OR_SENSITIVE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix),
  );
}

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
        // Never cache external exchange rate APIs in Service Worker Cache Storage.
        {
          matcher: ({ url }) =>
            url.hostname === "ve.dolarapi.com" || url.hostname === "pydolarve.org",
          handler: new NetworkOnly(),
        },
        // Never cache auth pages, server API endpoints, or RSC flight payloads containing private data.
        {
          matcher: ({ request, sameOrigin, url: { pathname } }) =>
            sameOrigin &&
            (isAuthOrPrivatePath(pathname) ||
              request.headers.get("RSC") === "1" ||
              request.headers.get("Next-Router-Prefetch") === "1"),
          handler: new NetworkOnly(),
        },
        // Immutable Next.js hashed build assets: serve CacheFirst with 30-day retention.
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
        // Static PWA icons and manifest only.
        {
          matcher: ({ sameOrigin, url: { pathname } }) =>
            sameOrigin &&
            (pathname.startsWith("/icons/") || pathname === "/manifest.webmanifest"),
          handler: new StaleWhileRevalidate({
            cacheName: "pwa-static-assets",
            plugins: [
              new ExpirationPlugin({
                maxEntries: 24,
                maxAgeSeconds: 7 * 24 * 60 * 60,
              }),
            ],
          }),
        },
        // App shell navigations (excluding auth routes): NetworkFirst with 3s timeout.
        {
          matcher: ({ request, sameOrigin, url: { pathname } }) =>
            sameOrigin && request.mode === "navigate" && !isAuthOrPrivatePath(pathname),
          handler: new NetworkFirst({
            cacheName: "pages-navigation",
            networkTimeoutSeconds: 3,
            plugins: [
              new ExpirationPlugin({
                maxEntries: 24,
                maxAgeSeconds: 24 * 60 * 60,
              }),
            ],
          }),
        },
      ];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: customRuntimeCaching,
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

self.addEventListener("message", (event) => {
  const msgEvent = event as MessageEvent<{ type?: string }>;
  if (msgEvent.data?.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

serwist.addEventListeners();
