import type { ReactNode } from 'react';

import DemoLayout from '~/components/layouts/DemoLayout';

export default function DemoGroupLayout({ children }: { children: ReactNode }) {
  return <DemoLayout>{children}</DemoLayout>;
}
