import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/app/providers";
import { ServiceWorkerRegister } from "@/components/app/service-worker-register";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Briannoel ERP",
  description:
    "ERP de venta de campo en ruta — crédito y contado, multi-moneda (USD referencial), offline-first",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#3730a3",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {process.env.NODE_ENV !== "production" ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{var attrs=['bis_skin_checked','bis_register'];function clean(root){if(!root||!root.querySelectorAll)return;for(var a=0;a<attrs.length;a++){var name=attrs[a];var els=root.querySelectorAll('['+name+']');for(var i=0;i<els.length;i++){els[i].removeAttribute(name);}}}clean(document);new MutationObserver(function(m){for(var i=0;i<m.length;i++){var t=m[i].target;if(t&&t.removeAttribute&&m[i].attributeName){t.removeAttribute(m[i].attributeName);}}}).observe(document.documentElement,{attributes:true,subtree:true,attributeFilter:attrs});}catch(e){}})();`,
            }}
          />
        ) : null}
      </head>
      <body className="flex min-h-dvh flex-col" suppressHydrationWarning>
        <ServiceWorkerRegister />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
