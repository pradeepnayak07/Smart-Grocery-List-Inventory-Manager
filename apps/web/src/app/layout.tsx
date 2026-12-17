import type { Metadata } from "next";
import ServiceWorkerRegister from "./service-worker-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Grocery Manager",
  description:
    "Manage household groceries, inventory, shopping lists, receipts and expiry reminders in one place.",
  manifest: "/manifest.webmanifest",
  applicationName: "Smart Grocery Manager",
  appleWebApp: {
    capable: true,
    title: "Smart Grocery",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport = {
  themeColor: "#21834d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}