'use client';

import { ClerkLoaded } from '@clerk/nextjs';
import { Container } from '@mui/material';

import type { ReactNode } from 'react';

import { UserSync } from '~/components/identity/UserSync';

type LayoutProps = { children: ReactNode };

const Layout = ({ children }: LayoutProps) => {
  return (
    <>
      <ClerkLoaded>
        <UserSync />
      </ClerkLoaded>
      <Container maxWidth="md" sx={{ my: 7 }}>
        <main>{children}</main>
      </Container>
    </>
  );
};

export default Layout;
