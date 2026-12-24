import type { Metadata, Viewport } from "next";
import { Anybody, Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/lib/data";

// Both carry every Vietnamese diacritic; the old display face did not and fell back mid-word.
const display = Anybody({ subsets: ["latin", "vietnamese"], axes: ["wdth"], variable: "--font-display-face", display: "swap" });
const body = Be_Vietnam_Pro({ subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700"], variable: "--font-body-face", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://sport-community.tuananhha1710.workers.dev"),
  title: { default: `${BRAND}: tìm sân, tuyển kèo`, template: `%s · ${BRAND}` },
  description: "Tìm sân có ảnh, địa chỉ và số liên hệ, vào kèo đang thiếu người, hoặc mở kèo rồi mời đúng vị trí. Bóng đá, pickleball, cầu lông, tennis, bóng rổ, bóng chuyền, bóng bàn.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: BRAND,
    title: `${BRAND}: tìm sân, tuyển kèo quanh bạn`,
    description: "Tìm sân gần bạn có địa chỉ, giờ mở cửa và số liên hệ; vào kèo đang thiếu người hoặc mở kèo rủ bạn chơi.",
    images: [{ url: "/assets/og-share.png", width: 1200, height: 630, alt: `${BRAND} — Tìm sân, tuyển kèo quanh bạn` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND}: tìm sân, tuyển kèo quanh bạn`,
    description: "Tìm sân gần bạn, vào kèo đang thiếu người hoặc mở kèo mời đúng vị trí.",
    images: ["/assets/og-share.png"],
  },
};

export const viewport: Viewport = { themeColor: "#0f2f23", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
