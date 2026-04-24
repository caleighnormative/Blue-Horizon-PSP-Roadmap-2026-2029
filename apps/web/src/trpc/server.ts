import 'server-only';

import { createHydrationHelpers } from '@trpc/react-query/rsc';
import { cache } from 'react';

import type { AppRouter } from '~/server/routers/_app';

import { createCaller } from '~/server/routers/_app';
import { createContext as createTRPCContext } from '~/server/context';

import { makeQueryClient } from './query-client';

const getQueryClient = cache(makeQueryClient);
const getContext = cache(createTRPCContext);

export const { trpc: serverTrpc, HydrateClient } =
  createHydrationHelpers<AppRouter>(createCaller(getContext), getQueryClient);
