import type { inferRouterOutputs } from '@trpc/server';
import type { InfiniteQueryObserverResult } from '@tanstack/react-query';
import type { AppRouter } from '~/server/routers/_app';

type RouterOutput = inferRouterOutputs<AppRouter>;
type PostsQueryType = InfiniteQueryObserverResult<
  {
    pages: RouterOutput['post']['list'][];
    pageParams: (string | null | undefined)[];
  },
  unknown
>;

export function getNextPageButtonMessage({
  postsQuery,
}: {
  postsQuery: PostsQueryType;
}) {
  if (postsQuery.isFetchingNextPage) {
    return 'Loading more...';
  }

  if (postsQuery.hasNextPage) {
    return 'Load More';
  }

  return 'Nothing more to load';
}

export function getSharingPrivacyMessage({
  organization,
}: {
  organization?: { id: string; name: string } | null;
}) {
  return organization?.id
    ? `This entry will be shared with ${organization.name} `
    : 'This entry will be private';
}
