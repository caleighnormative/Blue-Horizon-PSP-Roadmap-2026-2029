'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useAuth } from '@clerk/nextjs';
import { CourierProvider } from '@trycourier/react-provider';
import { IInboxMessagePreview } from '@trycourier/core';

import { trpc } from '~/utils/trpc';

type NotificationProviderProps = {
  children: ReactNode;
};

const CourierInboxReadyContext = createContext(false);
export const useCourierInboxReady = () => useContext(CourierInboxReadyContext);

export const NotificationProvider = ({
  children,
}: NotificationProviderProps) => {
  const { userId } = useAuth();
  const utils = trpc.useUtils();
  const inboxEnabled = process.env.NEXT_PUBLIC_COURIER_INBOX_ENABLED === 'true';

  const { data: tokenData } = trpc.notification.getAuthToken.useQuery(
    undefined,
    {
      // Only fetch if we have a userId and Courier is configured
      enabled: !!userId && inboxEnabled,
      // Refetch token every 6 days (before the 7 day expiration)
      refetchInterval: 6 * 24 * 60 * 60 * 1000,
    },
  );

  if (!inboxEnabled) {
    return children;
  }

  const inboxReady = !!userId && !!tokenData?.token;

  const handleOnMessage = (message: IInboxMessagePreview) => {
    if (message.data?.documentId) {
      utils.document.list.invalidate();
      utils.document.byId.invalidate({ id: message.data.documentId });
    }

    return message;
  };

  return (
    <CourierInboxReadyContext.Provider value={inboxReady}>
      {inboxReady ? (
        <CourierProvider
          userId={userId}
          authorization={tokenData.token}
          onMessage={(message) => {
            if (!message) return;
            return handleOnMessage(message as IInboxMessagePreview);
          }}
        >
          {children}
        </CourierProvider>
      ) : (
        children
      )}
    </CourierInboxReadyContext.Provider>
  );
};
