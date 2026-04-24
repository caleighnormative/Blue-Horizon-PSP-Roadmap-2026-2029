import { z } from 'zod';

import { prisma, type Prisma } from '~/server/prisma';
import { router, protectedProcedure } from '~/server/trpc';

const defaultUserSelect = {
  id: true,
  email: true,
  fullName: true,
  imageUrl: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export const identityRouter = router({
  sync: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        email: z.string().email().nullable(),
        fullName: z.string().nullable(),
        imageUrl: z.string().url().nullable(),
      }),
    )
    .mutation(async ({ input }) => {
      const { id, ...rest } = input;
      const user = await prisma.user.upsert({
        where: { id },
        update: rest,
        create: input,
        select: defaultUserSelect,
      });
      return user;
    }),

  current: protectedProcedure.query(async ({ ctx }) => {
    const user = await prisma.user.findUnique({
      where: { id: ctx.auth.userId },
      select: defaultUserSelect,
    });
    return user;
  }),
});
