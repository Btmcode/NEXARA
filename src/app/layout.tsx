import type { Metadata } from "next";
import { Inter_Tight, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const interTight = Inter_Tight({
  variable: "--font-sans-tight",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono-jb",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Nexara — The AI Compute Marketplace",
  description:
    "Rent on-demand GPUs across global datacenters. Deploy pods in seconds, pay per second, scale from one GPU to thousands. The AI developer cloud built for builders.",
  keywords: [
    "GPU cloud",
    "AI compute",
    "GPU marketplace",
    "H100",
    "A100",
    "RTX 4090",
    "serverless GPU",
    "machine learning infrastructure",
  ],
  authors: [{ name: "Nexara" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "Nexara — The AI Compute Marketplace",
    description: "On-demand GPUs. Per-second billing. Global regions.",
    siteName: "Nexara",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nexara — The AI Compute Marketplace",
    description: "On-demand GPUs. Per-second billing. Global regions.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="dark" suppressHydrationWarning>
      <body
        className={`${interTight.variable} ${jetbrainsMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
