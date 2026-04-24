import type { Metadata } from 'next';

import { env } from '~/server/env';

import RustChatClient from './RustChatClient';

export const metadata: Metadata = { title: 'Python + Rust Chat' };

async function checkService(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${url}/health/ready`, {
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export default async function RustChatPage() {
  const rustUrl = env.RUST_API_URL;
  const pythonUrl = env.PYTHON_API_URL;
  const internalKey = env.INTERNAL_API_KEY;

  const [rustAvailable, pythonAvailable] = await Promise.all([
    rustUrl && internalKey ? checkService(rustUrl) : Promise.resolve(false),
    pythonUrl && internalKey ? checkService(pythonUrl) : Promise.resolve(false),
  ]);

  return (
    <RustChatClient
      rustAvailable={rustAvailable}
      pythonAvailable={pythonAvailable}
    />
  );
}
