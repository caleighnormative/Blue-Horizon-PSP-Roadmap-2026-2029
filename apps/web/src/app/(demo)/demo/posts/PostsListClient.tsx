'use client';

import Link from 'next/link';
import { TextFieldElement } from 'react-hook-form-mui';
import { Fragment, useState } from 'react';
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Divider,
  Stack,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Grid,
  Alert,
} from '@mui/material';
import { yellow } from '@mui/material/colors';
import { AddLink, PrivacyTip, Close } from '@mui/icons-material';
import { useOrganization, useUser } from '@clerk/nextjs';

import { trpc } from '~/utils/trpc';
import {
  getNextPageButtonMessage,
  getSharingPrivacyMessage,
} from '~/utils/demo/posts.client';
import { Form, useZodForm } from '~/components/Form';
import BackdropLoader from '~/components/BackdropLoader';
import { addPostSchemaValidation } from '~/server/validation/post';
import { PostActions } from '~/components/demo/posts/PostActions';

type Props = {
  enableAiPostActions: boolean;
};

export default function PostsListClient({ enableAiPostActions }: Props) {
  const utils = trpc.useUtils();
  const user = useUser();
  const organization = useOrganization();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleOpenDialog = () => setIsDialogOpen(true);
  const handleCloseDialog = () => setIsDialogOpen(false);

  const form = useZodForm({
    schema: addPostSchemaValidation,
    defaultValues: {
      url: '',
    },
    navigationGuardEnabled: isDialogOpen,
  });

  const postsQuery = trpc.post.list.useInfiniteQuery(
    {
      limit: 5,
    },
    {
      getNextPageParam(lastPage) {
        return lastPage.nextCursor;
      },
    },
  );

  const addPost = trpc.post.add.useMutation({
    async onSuccess() {
      await utils.post.list.invalidate();
      handleCloseDialog();
    },
  });

  const hasPosts =
    postsQuery.data?.pages.length && postsQuery.data.pages[0].items.length > 0;

  return (
    <div>
      <div>
        <Dialog
          open={isDialogOpen}
          onClose={handleCloseDialog}
          aria-labelledby="alert-dialog-title"
          fullWidth
        >
          <DialogTitle id="alert-dialog-title">Add a Post</DialogTitle>
          <IconButton
            aria-label="close"
            onClick={handleCloseDialog}
            sx={(theme) => ({
              position: 'absolute',
              right: 8,
              top: 8,
              color: theme.palette.grey[500],
            })}
          >
            <Close />
          </IconButton>
          <Form
            form={form}
            handleSubmit={async (values) => {
              await addPost.mutateAsync(values);
              form.reset();
            }}
          >
            <DialogContent>
              <TextFieldElement
                label="URL"
                name="url"
                fullWidth
                type="url"
                placeholder="Enter URL to share"
                required
              />
              {addPost.error && (
                <Typography color="error" sx={{ mt: 1 }}>
                  {addPost.error.message}
                </Typography>
              )}
              <Stack direction="row" alignItems="center" gap={0.5} mt={1}>
                <PrivacyTip />
                <Typography variant="body2">
                  {getSharingPrivacyMessage({
                    organization: organization.organization,
                  })}
                </Typography>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={handleCloseDialog}>Cancel</Button>
              <Button
                variant="contained"
                type="submit"
                loading={addPost.isPending}
              >
                Share
              </Button>
            </DialogActions>
          </Form>
        </Dialog>
        <Grid container spacing={3}>
          <Grid size="grow">
            <Typography variant="h3" component="h1" gutterBottom>
              {organization.organization?.name ?? user.user?.fullName}&apos;s
              Posts
            </Typography>
          </Grid>
          <Grid size="auto">
            <Button
              variant="contained"
              endIcon={<AddLink />}
              onClick={handleOpenDialog}
              size="small"
            >
              New
            </Button>
          </Grid>
        </Grid>
        {!hasPosts && (
          <p>Nothing to see here yet, add a post to get started.</p>
        )}
        <br />

        <BackdropLoader open={postsQuery.isPending} />

        <Stack spacing={3}>
          {postsQuery.data?.pages.map((page, index) => (
            <Fragment key={page.items[0]?.id ?? index}>
              {page.items.map((post) => (
                <Card
                  variant="outlined"
                  sx={
                    post.id === addPost.data?.id
                      ? { backgroundColor: yellow[50] }
                      : null
                  }
                  key={post.id}
                >
                  <CardContent>
                    <Typography variant="h6" component="h2" gutterBottom>
                      <Link
                        href={post.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {post.title}
                      </Link>
                    </Typography>
                    <Typography component="p" sx={{ maxWidth: 700 }}>
                      {new URL(post.url).hostname.replace('www.', '')} -{' '}
                      {post.text}
                    </Typography>

                    <Box sx={{ mt: 2, maxWidth: '500px' }}>
                      {enableAiPostActions ? (
                        <PostActions post={post} />
                      ) : (
                        <Alert severity="info">
                          Add an <code>ANTHROPIC_API_KEY</code> or{' '}
                          <code>OPENAI_API_KEY</code> in <code>.env</code> to
                          enable AI actions on posts.
                        </Alert>
                      )}
                    </Box>
                  </CardContent>
                  <Divider />
                  <Grid
                    display="flex"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ p: 2 }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      {post.user?.imageUrl && (
                        <Avatar
                          alt={post.user?.fullName ?? ''}
                          src={post.user?.imageUrl}
                          sx={{ width: 26, height: 26, mr: 1 }}
                        />
                      )}
                      <Typography variant="body2">
                        {post.user?.fullName && (
                          <span>{post.user.fullName}</span>
                        )}{' '}
                        - {new Date(post.createdAt).toLocaleDateString()}
                      </Typography>
                    </Box>
                    <Button
                      component={Link}
                      href={`/demo/posts/${encodeURIComponent(post.id)}`}
                      size="small"
                      variant="outlined"
                    >
                      View / Debug
                    </Button>
                  </Grid>
                </Card>
              ))}
            </Fragment>
          ))}
        </Stack>
        {hasPosts && (
          <Button
            sx={{ mt: 3 }}
            variant="outlined"
            onClick={() => postsQuery.fetchNextPage()}
            disabled={!postsQuery.hasNextPage}
            loading={postsQuery.isFetchingNextPage}
          >
            {getNextPageButtonMessage({ postsQuery })}
          </Button>
        )}
      </div>
    </div>
  );
}
