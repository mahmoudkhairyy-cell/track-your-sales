import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { APP_DISCLAIMER, APP_NAME, BRAND_BY } from "@/lib/constants";
import "./2-globals.css";
import "./decorated.css";
import "./manager-polish.css";
import "./role-orn.css";
import "../components/motion-kit.css";
import "../components/transitions-dev.css";
import { PwaRegister } from "@/components/PwaRegister";
import { APP_BASE_PATH } from "@/lib/app-config";

export const metadata: Metadata = {
  title: `${APP_NAME} ${BRAND_BY}`,
  description: `${APP_DISCLAIMER} — ${BRAND_BY}.`,
  openGraph: {
    title: `${APP_NAME} ${BRAND_BY}`,
    description: "تراك يور سيلز — راقب .. حلل .. حقق المزيد",
    url: "https://mahmoudkhairyy-cell.github.io/track-your-sales/",
    siteName: APP_NAME,
    locale: "ar_EG",
    type: "website",
    images: [{ url: "https://mahmoudkhairyy-cell.github.io/track-your-sales/og-image.png", width: 1200, height: 630, alt: "Track Your Sales" }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["https://mahmoudkhairyy-cell.github.io/track-your-sales/og-image.png"],
  },
  // تطبيق الموظف هو الهوية الافتراضية؛ قسم /area/ يستبدلها بمانيفست مدير المنطقة.
  manifest: `${APP_BASE_PATH}/manifest.webmanifest`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ff7900",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('tys.theme');var d=t==='dark'||t==='aurora-dark'||t==='space';if(d)document.documentElement.setAttribute('data-theme','dark')}catch(e){}" }} />
        {/* الخطوط كلها محلية: ملف Cairo المتغير هو اللي بيرسم التطبيق فعليًا (TysCairo)،
            وخطوط جوجل القديمة (Mada / Noto Naskh / Cairo) مكانتش بتتحمّل خالص في أي صفحة،
            فشيلناها مع اتصالين خارجيين كانوا بيتفتحوا مع كل فتحة للتطبيق. */}
        <link rel="preload" href={`${APP_BASE_PATH}/fonts/1-cairo-arabic-variable.woff2`} as="font" type="font/woff2" crossOrigin="" />
        <link rel="icon" href={`${APP_BASE_PATH}/logo-mark-v3.png`} type="image/png" />
        <link rel="apple-touch-icon" href={`${APP_BASE_PATH}/app-icon-emp-192-v3.png`} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Track Sales" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      </head>
      <body className="min-h-screen bg-[#fffaf5] antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
