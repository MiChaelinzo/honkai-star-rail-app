import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import { PwaRegister } from '@/components/pwa-register'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

const SITE_URL = 'https://honkai-star-rail-app.vercel.app'
const TITLE = 'Astral Warp Archive — Multi-Game Gacha Pull Tracker'
const DESCRIPTION =
  'Track pulls and pity across 13 gacha games. Import Honkai: Star Rail, Genshin Impact and Zenless Zone Zero pull history, plan banners, and unlock supporter tools for a one-time $5.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: '%s | Astral Warp Archive',
  },
  description: DESCRIPTION,
  keywords: [
    'gacha pull tracker',
    'Honkai Star Rail warp tracker',
    'Genshin Impact wish tracker',
    'Zenless Zone Zero pull history',
    'pity tracker',
    'UIGF import',
    'SRGF import',
    'gacha pity calculator',
  ],
  applicationName: 'Astral Warp Archive',
  authors: [{ name: 'CyberWorld' }],
  creator: 'CyberWorld',
  publisher: 'CyberWorld',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'Astral Warp Archive',
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: '/astral-warp-archive-hero.png',
        alt: 'Astral Warp Archive multi-game gacha pull tracker',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/astral-warp-archive-hero.png'],
  },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Astral Warp',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#111022',
}

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Astral Warp Archive',
  url: SITE_URL,
  description: DESCRIPTION,
  applicationCategory: 'EntertainmentApplication',
  operatingSystem: 'Web',
  offers: {
    '@type': 'Offer',
    price: '5',
    priceCurrency: 'USD',
    description: 'One-time supporter contribution unlocking supporter tools.',
  },
  publisher: { '@type': 'Organization', name: 'CyberWorld' },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} bg-background`}
    >
      <body className="font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {children}
        <PwaRegister />
        <Toaster position="top-center" />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
