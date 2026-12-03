import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import NjoftimetProvider from "@/components/Njoftimet";
import Pwa from "@/components/Pwa";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "RideShare AAB",
  description: "Gjej një udhëtim të përbashkët për në AAB",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sq" className={inter.className}>
      <body>
        <div className="telefoni">
          <Pwa />
          <NjoftimetProvider>{children}</NjoftimetProvider>
        </div>
      </body>
    </html>
  );
}
