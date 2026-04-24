import type { Metadata } from 'next';

import DemoIndexClient from './DemoIndexClient';

export const metadata: Metadata = { title: 'Demo Applications' };

export default function DemoPage() {
  return <DemoIndexClient />;
}
