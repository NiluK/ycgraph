import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ConvexClientProvider } from "@/components/providers/convex-provider";
import { Toaster } from "@/components/ui/sonner";
import NextTopLoader from "nextjs-toploader";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ycgraph.com";

export const metadata: Metadata = {
  title: "YCGraph - Y Combinator Ecosystem Network",
  description:
    "Explore the Y Combinator ecosystem through an interactive network graph. Discover connections between 5,600+ YC companies, founders, and batches.",
  metadataBase: new URL(siteUrl),
  keywords: [
    "Y Combinator",
    "YC",
    "startups",
    "network graph",
    "ecosystem",
    "founders",
    "batches",
  ],
  authors: [{ name: "YCGraph" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "YCGraph",
    title: "YCGraph - Y Combinator Ecosystem Network",
    description:
      "Explore the Y Combinator ecosystem through an interactive network graph.",
  },
  twitter: {
    card: "summary_large_image",
    title: "YCGraph - Y Combinator Ecosystem Network",
    description:
      "Explore the Y Combinator ecosystem through an interactive network graph.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ConvexClientProvider>
          <NextTopLoader
            color="hsl(var(--primary))"
            showSpinner={false}
            height={2}
            shadow={false}
          />
          {children}
          <Toaster />
        </ConvexClientProvider>
      </body>
    </html>
  );
}
