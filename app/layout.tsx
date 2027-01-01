import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";

const defaultUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "Geldtracker",
  description: "Volg je rekeningen, uitgaven en spaardoelen op één plek.",
  applicationName: "Geldtracker",
  openGraph: {
    title: "Geldtracker",
    description: "Volg je rekeningen, uitgaven en spaardoelen op één plek.",
    locale: "nl_BE",
    images: [{ url: "/icons/geldtracker-512.png", width: 512, height: 512, alt: "Geldtracker" }],
  },
  twitter: { card: "summary" },
  appleWebApp: { capable: true, title: "Geldtracker" },
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl-BE" suppressHydrationWarning>
      <body className={`${geistSans.className} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
