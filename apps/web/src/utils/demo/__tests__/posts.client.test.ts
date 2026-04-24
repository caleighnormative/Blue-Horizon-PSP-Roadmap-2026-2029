/* eslint-disable  @typescript-eslint/no-explicit-any */

import { getNextPageButtonMessage } from '../posts.client';

describe('getNextPageButtonMessage', () => {
  it('should return "Loading more..." when fetching next page', () => {
    const postsQuery = {
      isFetchingNextPage: true,
      hasNextPage: true,
    } as any;

    expect(getNextPageButtonMessage({ postsQuery })).toBe('Loading more...');
  });

  it('should return "Load More" when there is a next page', () => {
    const postsQuery = {
      isFetchingNextPage: false,
      hasNextPage: true,
    } as any;

    expect(getNextPageButtonMessage({ postsQuery })).toBe('Load More');
  });

  it('should return "Nothing more to load" when there is no next page', () => {
    const postsQuery = {
      isFetchingNextPage: false,
      hasNextPage: false,
    } as any;

    expect(getNextPageButtonMessage({ postsQuery })).toBe(
      'Nothing more to load',
    );
  });
});
