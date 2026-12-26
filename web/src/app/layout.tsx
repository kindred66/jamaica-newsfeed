import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { SplashScreen } from '@/components/SplashScreen';
import './globals.css';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.myjamaicanewsfeed.com';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'My Jamaica News Feed — News From Yaad',
  description: 'My Jamaica News Feed — News From Yaad',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'My Jamaica News Feed',
    title: 'My Jamaica News Feed — News From Yaad',
    description: 'News From Yaad',
    images: [{ url: '/logo-icon.png', width: 2048, height: 2048, alt: 'My Jamaica News Feed' }],
  },
  twitter: {
    card: 'summary',
    title: 'My Jamaica News Feed — News From Yaad',
    description: 'News From Yaad',
    images: ['/logo-icon.png'],
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'My Jamaica News Feed',
  },
  icons: {
    icon: [{ url: '/favicon.png', type: 'image/png' }],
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
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} dark h-full antialiased`}>
      <body className="min-h-full bg-[#060708] text-zinc-100 font-sans selection:bg-[#009B3A]/40 selection:text-[#FED100]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#FED100] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#060708] focus:shadow-lg"
        >
          Skip to main content
        </a>
        <SplashScreen />
        {children}
      </body>
    </html>
  );
}
