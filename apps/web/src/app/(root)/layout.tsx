import type { ReactNode } from 'react';

import DefaultLayout from '~/components/layouts/DefaultLayout';

export default function RootGroupLayout({ children }: { children: ReactNode }) {
  return <DefaultLayout>{children}</DefaultLayout>;
}
