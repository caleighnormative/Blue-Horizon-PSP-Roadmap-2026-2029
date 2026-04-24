import { auth } from '@clerk/nextjs/server';

export const createContext = async (opts?: { req?: Request }) => {
  return { auth: await auth(), req: opts?.req };
};

export type Context = Awaited<ReturnType<typeof createContext>>;
