'use client';

import Link from 'next/link';

export default function AdminPageClient() {
  return (
    <div className="flex flex-col items-center justify-center h-screen text-center">
      <Link href="/" className="text-gray-300 underline">
        Home
      </Link>
      <div className="flex flex-col">
        <h1 className="text-9xl font-bold">Admin</h1>
        <h2 className="text-4xl font-bold">Test protected route with Clerk</h2>
      </div>
    </div>
  );
}
