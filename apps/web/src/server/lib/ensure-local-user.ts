import { prisma } from '~/server/prisma';

/**
 * Ensures a `User` row exists for the Clerk user id. Post/Document FKs require it;
 * client `identity.sync` may not have completed yet.
 */
export async function ensureLocalUser(userId: string) {
  await prisma.user.upsert({
    where: { id: userId },
    create: { id: userId },
    update: {},
  });
}
