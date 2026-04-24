'use client';

import { ClerkLoaded } from '@clerk/nextjs';
import { Container } from '@mui/material';

import type { ReactNode } from 'react';

import { UserSync } from '~/components/identity/UserSync';
import { Header } from '~/components/demo/Header';
import { NotificationProvider } from '~/components/demo/NotificationProvider';

type LayoutProps = { children: ReactNode };

const Layout = ({ children }: LayoutProps) => {
  return (
    <NotificationProvider>
      <ClerkLoaded>
        <UserSync />
      </ClerkLoaded>
      <Header />
      <Container maxWidth="md" sx={{ my: 7 }}>
        <main>{children}</main>
      </Container>
    </NotificationProvider>
  );
};

export default Layout;
