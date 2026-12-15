import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { BottomNav } from "@/components/BottomNav";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["500", "600"],
});

export const metadata: Metadata = {
  title: "Turnos · Control de Asistencia",
  description: "Gestión diaria y mensual de horarios y asistencias",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Turnos",
  },
};

export const viewport: Viewport = {
  themeColor: "#ea044e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="font-sans min-h-screen">
        {children}
        <BottomNav />
      </body>
    </html>
  );
}