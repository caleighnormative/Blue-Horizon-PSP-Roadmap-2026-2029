import type { Metadata } from 'next';

import AdminPageClient from './AdminPageClient';

export const metadata: Metadata = { title: 'Admin' };

export default function AdminPage() {
  return <AdminPageClient />;
}
