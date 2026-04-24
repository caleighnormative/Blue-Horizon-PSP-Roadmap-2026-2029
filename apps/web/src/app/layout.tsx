import { Inter } from 'next/font/google';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import { ClerkProvider } from '@clerk/nextjs';

import type { Metadata, Viewport } from 'next';

import { AnalyticsLoader } from '~/lib/analytics';
import { getClerkPublishableKey } from '~/lib/clerkPublishableKey';
import AppProviders from '~/components/AppProviders';
import '~/styles/globals.scss';

export const metadata: Metadata = {
  title: { template: '%s | Normative', default: 'Normative' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
});

// Force dynamic rendering so ClerkProvider reads the publishable key from the
// runtime environment on every request — prevents an empty build-time value
// being baked into the pre-rendered RSC payload when the Docker build arg is
// unavailable (common in Heroku container builds).
export const dynamic = 'force-dynamic';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.className}>
      <body>
        <AppRouterCacheProvider>
          <ClerkProvider publishableKey={getClerkPublishableKey()}>
            <AppProviders>
              <AnalyticsLoader />
              {children}
            </AppProviders>
          </ClerkProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
