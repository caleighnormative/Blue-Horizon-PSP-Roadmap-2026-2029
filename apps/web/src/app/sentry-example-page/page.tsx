import type { Metadata } from 'next';

import SentryExampleClient from './SentryExampleClient';

export const metadata: Metadata = { title: 'Sentry Onboarding' };

export default function SentryExamplePage() {
  return <SentryExampleClient />;
}
