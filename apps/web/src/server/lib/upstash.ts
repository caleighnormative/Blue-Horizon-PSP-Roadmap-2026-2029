import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { Client } from '@upstash/workflow';

const upstashIsConfigured =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN;

const rateLimiter = upstashIsConfigured
  ? new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(5, '1 m'),
    })
  : null;

const redis = upstashIsConfigured ? Redis.fromEnv() : null;

const workflowIsConfigured =
  process.env.QSTASH_TOKEN &&
  process.env.QSTASH_NEXT_SIGNING_KEY &&
  process.env.QSTASH_CURRENT_SIGNING_KEY;

const workflowClient = workflowIsConfigured
  ? new Client({ token: process.env.QSTASH_TOKEN! })
  : null;

export { rateLimiter, workflowClient, redis };
