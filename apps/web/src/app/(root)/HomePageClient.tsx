'use client';

import { Typography } from '@mui/material';
import Link from 'next/link';

export default function HomePageClient() {
  return (
    <div>
      <Typography variant="h1">Available Applications</Typography>
      <ul>
        <li>
          <Link href="/demo">Demos</Link>
        </li>
      </ul>
    </div>
  );
}
