import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/app/AppShell";
import "./globals.css";
import "./world.css";
// Every stylesheet loads here, once, so a page looks the same however you reach it.
import "./tree.css";
import "./coach.css";
import "@/components/planet/planet.css";

const display = Fraunces({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-fraunces" });
const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = {
  title: "LearningTo: how a concept grows",
  description: "Each concept you learn is a plant. It grows only from what you recall on your own, and it shows when recall is fading.",
  // The manifest (display standalone) and Home Screen settings: iPhone allows web push only for a site added to the
  // Home Screen this way (WebKit, "Web Push for Web Apps on iOS and iPadOS"), so reminders depend on them.
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "LearningTo", statusBarStyle: "default" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="world-shell world">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
