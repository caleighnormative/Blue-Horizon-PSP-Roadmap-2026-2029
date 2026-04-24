'use client';

import { useState } from 'react';
import {
  AppBar,
  Box,
  Container,
  Button,
  IconButton,
  Drawer,
  Divider,
  MenuItem,
  useMediaQuery,
} from '@mui/material';
import { Menu, CloseRounded } from '@mui/icons-material';
import {
  SignInButton,
  UserButton,
  OrganizationSwitcher,
  useAuth,
} from '@clerk/nextjs';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import { Inbox } from '@trycourier/react-inbox';

import Logo from '~/components/icons/Logo';
import StyledToolbar from '~/components/mui/CustomizedToolbar';
import { useCourierInboxReady } from '~/components/demo/NotificationProvider';

import styles from './Header.module.scss';

export const Header = () => {
  const [open, setOpen] = useState(false);
  const currentPath = usePathname();
  const { isSignedIn } = useAuth();
  const inboxReady = useCourierInboxReady();

  // Inbox can only be rendered once, so we'll use this to render instead of hide/show
  const isMediumUp = useMediaQuery((theme) => theme.breakpoints.up('md'));

  const toggleDrawer = (newOpen: boolean) => () => {
    setOpen(newOpen);
  };

  return (
    <>
      <AppBar
        position="fixed"
        sx={{
          backdropFilter: 'blur(15px)',
          boxShadow: '1px 1px 1px 0 rgba(0, 0, 0, 0.1)',
          bgcolor: 'transparent',
          backgroundImage: 'none',
          // mt: 2,
        }}
      >
        <Container maxWidth="md">
          <StyledToolbar disableGutters>
            <Box
              sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', px: 0 }}
            >
              <NextLink href="/" className={styles.logo}>
                <Logo height={22} />
              </NextLink>
              <Box
                sx={{
                  display: { xs: 'none', md: 'flex', gap: 10, marginLeft: 5 },
                }}
              >
                <Button
                  component={NextLink}
                  href="/demo/posts"
                  sx={{
                    textTransform: 'none',
                    textDecoration: currentPath?.startsWith('/demo/posts')
                      ? 'underline'
                      : 'none',
                  }}
                >
                  Posts
                </Button>
                <Button
                  component={NextLink}
                  href="/demo/documents"
                  sx={{
                    textTransform: 'none',
                    textDecoration: currentPath?.startsWith('/demo/documents')
                      ? 'underline'
                      : 'none',
                  }}
                >
                  Documents
                </Button>
              </Box>
            </Box>
            <Box
              sx={{
                display: { xs: 'none', md: 'flex' },
                gap: 1,
                alignItems: 'center',
              }}
            >
              {!isSignedIn && (
                <SignInButton mode="modal">
                  <Button variant="contained" size="small">
                    Sign in
                  </Button>
                </SignInButton>
              )}
              {isSignedIn && (
                <>
                  <OrganizationSwitcher
                    appearance={{
                      elements: {
                        userPreviewAvatarContainer__personalWorkspace: {
                          display: 'none',
                        },
                      },
                    }}
                  />
                  {process.env.NEXT_PUBLIC_COURIER_INBOX_ENABLED === 'true' &&
                    inboxReady &&
                    isMediumUp && (
                      <Box
                        sx={{
                          display: 'flex',
                          marginRight: 1.5,
                          alignItems: 'center',
                        }}
                      >
                        <Inbox />
                      </Box>
                    )}
                  <UserButton />
                </>
              )}
            </Box>
            <Box
              sx={{
                display: { xs: 'flex', md: 'none' },
                gap: 1,
                alignItems: 'center',
              }}
            >
              {process.env.NEXT_PUBLIC_COURIER_INBOX_ENABLED === 'true' &&
                !isMediumUp &&
                inboxReady &&
                isSignedIn && <Inbox />}

              <IconButton aria-label="Menu button" onClick={toggleDrawer(true)}>
                <Menu />
              </IconButton>
              <Drawer
                anchor="top"
                open={open}
                onClose={toggleDrawer(false)}
                PaperProps={{
                  sx: {
                    top: 'var(--template-frame-height, 0px)',
                  },
                }}
              >
                <Box sx={{ p: 2, backgroundColor: 'background.default' }}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                    }}
                  >
                    <IconButton onClick={toggleDrawer(false)}>
                      <CloseRounded />
                    </IconButton>
                  </Box>
                  <MenuItem
                    component={NextLink}
                    href="/demo/posts"
                    selected={currentPath?.startsWith('/demo/posts')}
                    onClick={toggleDrawer(false)}
                  >
                    Posts
                  </MenuItem>
                  <MenuItem
                    component={NextLink}
                    href="/demo/documents"
                    selected={currentPath?.startsWith('/demo/documents')}
                    onClick={toggleDrawer(false)}
                  >
                    Documents
                  </MenuItem>
                  <Divider sx={{ my: 3 }} />
                  {!isSignedIn && (
                    <MenuItem>
                      <Button variant="contained" size="small">
                        Sign in
                      </Button>
                    </MenuItem>
                  )}
                  {isSignedIn && (
                    <Box
                      sx={{
                        mx: 0.5,
                        mt: 2,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <OrganizationSwitcher
                        appearance={{
                          elements: {
                            userPreviewAvatarContainer__personalWorkspace: {
                              display: 'none',
                            },
                          },
                        }}
                      />
                      <UserButton />
                    </Box>
                  )}
                </Box>
              </Drawer>
            </Box>
          </StyledToolbar>
        </Container>
      </AppBar>
      {/* Duplicate the header for the sticky effect */}
      <Container maxWidth="md" sx={{ mt: 2, visibility: 'hidden' }}>
        <StyledToolbar disableGutters />
      </Container>
    </>
  );
};
