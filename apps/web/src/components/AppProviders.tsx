'use client';

import { NavigationGuardProvider } from 'next-navigation-guard';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import type { ReactNode } from 'react';

import { TRPCProvider } from '~/trpc/provider';
import theme from '~/styles/theme';

export default function AppProviders({ children }: { children: ReactNode }) {
  return (
    <NavigationGuardProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <TRPCProvider>{children}</TRPCProvider>
      </ThemeProvider>
    </NavigationGuardProvider>
  );
}
