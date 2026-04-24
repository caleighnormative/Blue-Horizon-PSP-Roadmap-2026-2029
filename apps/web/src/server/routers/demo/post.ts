/**
 *
 * This is an example router, you can delete this file and then update `../pages/api/trpc/[trpc].tsx`
 */
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { generateText } from 'ai';

import { fastModel, getChatProviderApiKeyError } from '~/server/lib/ai';
import { ensureLocalUser } from '~/server/lib/ensure-local-user';
import { prisma, type Prisma } from '~/server/prisma';
import { scrapeWebsite } from '~/utils/demo/posts.server';
import { addPostSchemaValidation } from '~/server/validation/post';
import { rateLimiter, redis } from '~/server/lib/upstash';
import { router, protectedProcedure } from '~/server/trpc';

/**
 * Default selector for Post.
 * It's important to always explicitly say which fields you want to return in order to not leak extra information
 * @link https://github.com/prisma/prisma/issues/9353
 */
export const defaultPostSelect = {
  id: true,
  userId: true,
  orgId: true,
  title: true,
  text: true,
  url: true,
  html: false,
  cleanContent: false,
  hasCleanContent: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      fullName: true,
      imageUrl: true,
    },
  },
} satisfies Prisma.PostSelect;

export const postRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).nullish(),
        cursor: z.string().nullish(),
      }),
    )
    .query(async ({ input, ctx }) => {
      /**
       * For pagination docs you can have a look here
       * @link https://trpc.io/docs/v11/useInfiniteQuery
       * @link https://www.prisma.io/docs/concepts/components/prisma-client/pagination
       */

      const limit = input.limit ?? 50;
      const { cursor } = input;

      // Select org posts when orgId is provided, otherwise select user posts with no org
      const findWhere = ctx.auth.orgId
        ? { orgId: ctx.auth.orgId }
        : { userId: ctx.auth.userId, orgId: null };

      const items = await prisma.post.findMany({
        select: defaultPostSelect,
        // get an extra item at the end which we'll use as next cursor
        take: limit + 1,
        where: {
          ...findWhere,
        },
        cursor: cursor
          ? {
              id: cursor,
            }
          : undefined,
        orderBy: {
          createdAt: 'desc',
        },
      });
      let nextCursor: typeof cursor | undefined = undefined;
      if (items.length > limit) {
        // Remove the last item and use it as next cursor
        const nextItem = items.pop()!;
        nextCursor = nextItem.id;
      }

      return {
        items: items,
        nextCursor,
      };
    }),
  byId: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .query(async ({ input }) => {
      const cacheKey = `post:${input.id}`;
      if (redis) {
        const cachedPost =
          await redis.get<
            Prisma.PostGetPayload<{ select: typeof defaultPostSelect }>
          >(cacheKey);

        if (cachedPost) {
          return cachedPost;
        }
      }

      const { id } = input;
      const post = await prisma.post.findUnique({
        where: { id },
        select: defaultPostSelect,
      });

      if (!post) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No post with id '${id}'`,
        });
      }

      if (redis) {
        await redis.set(cacheKey, JSON.stringify(post), { ex: 86400 });
      }

      return post;
    }),
  add: protectedProcedure
    .input(addPostSchemaValidation)
    .mutation(async ({ input, ctx }) => {
      await ensureLocalUser(ctx.auth.userId);

      const { title, text, html, cleanContent } = await scrapeWebsite(
        input.url,
      );

      const post = await prisma.post.create({
        data: {
          ...input,
          title: title || 'Untitled',
          text: text || 'No description available',
          html: html || '',
          cleanContent: cleanContent || '',
          hasCleanContent: Boolean(cleanContent) && cleanContent.length > 0,
          userId: ctx.auth.userId,
          orgId: ctx.auth.orgId,
        },
        select: defaultPostSelect,
      });

      if (post.userId !== ctx.auth.userId && post.orgId !== ctx.auth.orgId) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }

      return post;
    }),
  delete: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const { id } = input;

      // First verify the post exists and belongs to the user/org
      const post = await prisma.post.findUnique({
        where: { id },
        select: { userId: true, orgId: true },
      });

      if (!post) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No post with id '${id}'`,
        });
      }

      // Check if user owns the post or is in the correct org with admin role
      const isOwner = post.userId === ctx.auth.userId;
      const isOrgAdmin =
        post.orgId !== null &&
        post.orgId === ctx.auth.orgId &&
        ctx.auth.orgRole === 'org:admin';

      if (!isOwner && !isOrgAdmin) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }

      // Delete the post
      await prisma.post.delete({
        where: { id },
      });

      return { success: true };
    }),
  generateImpactAssessment: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const keyError = getChatProviderApiKeyError();
      if (keyError) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: keyError,
        });
      }

      if (rateLimiter) {
        const { success } = await rateLimiter.limit(ctx.auth.userId);
        if (!success) {
          throw new TRPCError({ code: 'TOO_MANY_REQUESTS' });
        }
      }

      const post = await prisma.post.findUnique({
        where: { id: input.id },
        select: {
          title: true,
          cleanContent: true,
        },
      });

      if (!post) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No post with id '${input.id}'`,
        });
      }

      if (!post.cleanContent) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Post content has not been cleaned yet',
        });
      }

      const completion = await generateText({
        model: fastModel,
        maxOutputTokens: 400,
        prompt: `Assess how this post might impact the future of Normative. This could include how politics or economics might impact the company. The title of the page is: ${post.title}. Keep it to 100 tokens or less. The first 5000 characters of the content is: ${post.cleanContent.slice(0, 5000)}`,
        system:
          'You are a helpful research assistant at a human centered design consultant called Normative. We are located in Toronto, Canada. We like solving valuable problems for our clients. We offer services to the health care industry (HCD strategy and design consultancy), provincial governments and the private sector.',
      });

      return {
        impactAssessment: completion.text,
        id: input.id,
        debug: {
          completion: {
            usage: {
              inputTokens: completion.usage.inputTokens ?? 0,
              outputTokens: completion.usage.outputTokens ?? 0,
            },
          },
          model: fastModel.modelId,
        },
      };
    }),
});
