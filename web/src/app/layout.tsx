import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.myjamaicanewsfeed.com';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'My Jamaica News Feed — Unbiased News & Gov Program Alerts',
  description:
    'Neutral, multi-source Jamaican news aggregator and Government Program & Public Notice alert feed. Free to read with direct outlet attribution.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'My Jamaica News Feed',
    title: 'My Jamaica News Feed — Unbiased News & Gov Program Alerts',
    description:
      'Neutral, multi-source Jamaican news aggregator and Government Program & Public Notice alert feed. Free to read with direct outlet attribution.',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'My Jamaica News Feed' }],
  },
  twitter: {
    card: 'summary',
    title: 'My Jamaica News Feed — Unbiased News & Gov Program Alerts',
    description:
      'Neutral, multi-source Jamaican news aggregator and Government Program & Public Notice alert feed.',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'My Jamaica News Feed',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#060708',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}>
      <body className="min-h-full bg-[#060708] text-zinc-100 font-sans selection:bg-[#009B3A]/40 selection:text-[#FED100]">
        {children}
      </body>
    </html>
  );
}
