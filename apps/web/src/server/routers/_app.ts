/**
 * This file contains the root router of your tRPC-backend
 */
import { createCallerFactory, router } from '../trpc';

import { identityRouter } from './identity';
import { postRouter } from './demo/post';
import { documentRouter } from './demo/document';
import { healthcheckRouter } from './healthcheck';
import { notificationRouter } from './notification';

export const appRouter = router({
  healthcheck: healthcheckRouter,
  post: postRouter,
  identity: identityRouter,
  document: documentRouter,
  notification: notificationRouter,
});

export const createCaller = createCallerFactory(appRouter);

export type AppRouter = typeof appRouter;
