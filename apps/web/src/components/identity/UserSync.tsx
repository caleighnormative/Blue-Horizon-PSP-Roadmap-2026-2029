'use client';

import { useEffect, useMemo } from 'react';
import { useUser } from '@clerk/nextjs';
import { useLocalStorage } from 'react-use';

import { trpc } from '~/utils/trpc';

const USER_SYNC_KEY = 'user_sync1000';

type UserLike = {
  id: string;
  primaryEmailAddress: { emailAddress: string } | null;
  fullName: string | null;
  imageUrl: string;
};

function createPersistedUser(user: UserLike) {
  return {
    id: user.id,
    email: user.primaryEmailAddress?.emailAddress ?? null,
    fullName: user.fullName ?? null,
    imageUrl: user.imageUrl,
  };
}

export function UserSync() {
  const { user } = useUser();
  const [localStorageValue, setLocalStorageValue, removeLocalStorageValue] =
    useLocalStorage<null | ReturnType<typeof createPersistedUser>>(
      USER_SYNC_KEY,
      null,
    );

  const parsedPersistedUser = useMemo(() => {
    return user ? createPersistedUser(user) : null;
  }, [user]);

  const utils = trpc.useUtils();

  const { mutate: syncUser } = trpc.identity.sync.useMutation({
    onSuccess(_data, variables) {
      setLocalStorageValue(variables as ReturnType<typeof createPersistedUser>);
      void utils.post.list.invalidate();
      void utils.document.list.invalidate();
    },
  });

  useEffect(() => {
    if (!user && localStorageValue) {
      removeLocalStorageValue();
      return;
    }

    if (
      !parsedPersistedUser ||
      JSON.stringify(parsedPersistedUser) === JSON.stringify(localStorageValue)
    )
      return;

    syncUser(parsedPersistedUser);
  }, [
    user,
    localStorageValue,
    parsedPersistedUser,
    removeLocalStorageValue,
    syncUser,
  ]);

  return null;
}
