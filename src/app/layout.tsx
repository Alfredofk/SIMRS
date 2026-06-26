import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import SessionProviderWrapper from "@/components/providers/SessionProviderWrapper";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "SIMRS - Sistem Informasi Manajemen Rumah Sakit",
  description: "Terminal Pintar Manajemen Rumah Sakit Profesional",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SIMRS App",
  },
  formatDetection: {
    telephone: false,
  },
};

import { PWARegister } from "@/components/providers/PWARegister";
import { HospitalSettingsProvider } from "@/components/providers/HospitalSettingsProvider";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <PWARegister />
        <SessionProviderWrapper>
          <HospitalSettingsProvider>
            <DashboardLayout>
              {children}
            </DashboardLayout>
          </HospitalSettingsProvider>
        </SessionProviderWrapper>
      </body>
    </html>
  );
}
