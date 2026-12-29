import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { SplashScreen } from '@/components/SplashScreen';
import './globals.css';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.myjamaicanewsfeed.com';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'My Jamaica News Feed — News From Yaad',
  description:
    'Multi-source Jamaican news, government notices, and public alerts aggregated from Jamaica Observer, Jamaica Gleaner, Nationwide 90FM, JIS, and TVJ.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'My Jamaica News Feed',
    title: 'My Jamaica News Feed — News From Yaad',
    description:
      'Multi-source Jamaican news, government notices, and public alerts from trusted Jamaican newsrooms.',
    images: [{ url: '/og-card.png', width: 1200, height: 630, alt: 'My Jamaica News Feed — News From Yaad' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'My Jamaica News Feed — News From Yaad',
    description:
      'Multi-source Jamaican news, government notices, and public alerts from trusted Jamaican newsrooms.',
    images: ['/og-card.png'],
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'My Jamaica News Feed',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.png', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0A0A0A',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();

  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} dark h-full antialiased`}>
      <head>
        <link rel="preconnect" href="https://www.jamaicaobserver.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://jamaica-gleaner.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://jis.gov.jm" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://i.ytimg.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full bg-[#060708] text-zinc-100 font-sans selection:bg-[#009B3A]/40 selection:text-[#FED100]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#FED100] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#060708] focus:shadow-lg"
        >
          Skip to main content
        </a>
        <SplashScreen />
        {children}
        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
