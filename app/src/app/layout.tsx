import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "IntentSwap - Intent-Based Swap Protocol on SUI",
  description: "Express swap intents, let solvers compete for the best price",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen`}
        style={{ background: "#0b0e17", color: "#f1f5f9" }}
      >
        <Providers>
          {/* Floating ambient orbs */}
          <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
            <div
              className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] rounded-full animate-float opacity-[0.07]"
              style={{
                background:
                  "radial-gradient(circle, #818cf8 0%, transparent 70%)",
              }}
            />
            <div
              className="absolute top-[40%] right-[-10%] w-[600px] h-[600px] rounded-full animate-float-delayed opacity-[0.05]"
              style={{
                background:
                  "radial-gradient(circle, #67e8f9 0%, transparent 70%)",
              }}
            />
            <div
              className="absolute bottom-[-15%] left-[30%] w-[400px] h-[400px] rounded-full animate-float opacity-[0.06]"
              style={{
                background:
                  "radial-gradient(circle, #a78bfa 0%, transparent 70%)",
              }}
            />
          </div>

          {/* Nav */}
          <nav className="glass sticky top-0 z-50 border-b border-white/5">
            <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2">
                <span className="text-xl font-bold gradient-text">
                  IntentSwap
                </span>
              </Link>
              <NavLinks />
            </div>
          </nav>

          {/* Main */}
          <main className="relative z-10 max-w-6xl mx-auto px-4 py-8">
            {children}
          </main>

          {/* Footer */}
          <footer className="relative z-10 border-t border-white/5 mt-16">
            <div className="max-w-6xl mx-auto px-4 py-6 text-center text-sm text-slate-500">
              IntentSwap — Built on SUI | Testnet
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
