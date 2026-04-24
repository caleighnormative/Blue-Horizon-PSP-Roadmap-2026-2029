'use client';

import { useOrganization, useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Avatar, Box, Button, Grid, Paper, Typography } from '@mui/material';
import { Delete } from '@mui/icons-material';

import type { RouterOutput } from '~/utils/trpc';

import BackdropLoader from '~/components/BackdropLoader';
import { trpc } from '~/utils/trpc';

type PostByIdOutput = RouterOutput['post']['byId'];

function PostItem(props: { readonly post: PostByIdOutput }) {
  const utils = trpc.useUtils();
  const { user } = useUser();
  const { organization, membership } = useOrganization();

  const { post } = props;
  const router = useRouter();

  const canDeletePost = (item: typeof post) => {
    return (
      item.userId === user?.id ||
      (item.orgId === organization?.id && membership?.role === 'org:admin')
    );
  };

  const deleteMutation = trpc.post.delete.useMutation({
    async onSuccess() {
      await utils.post.list.invalidate();
      router.push('/demo/posts');
    },
  });

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this post?')) {
      deleteMutation.mutate({ id: post.id });
    }
  };

  return (
    <div>
      <Box sx={{ mb: 3 }}>
        <Link href="./">Back</Link>
      </Box>
      <Grid container spacing={3}>
        <Grid size="grow">
          <Typography variant="h2" component="h1" gutterBottom>
            {post.title}
          </Typography>
        </Grid>
        <Grid size="auto">
          {canDeletePost(post) && (
            <Button
              variant="contained"
              endIcon={<Delete />}
              onClick={handleDelete}
              size="small"
              loading={deleteMutation.isPending || deleteMutation.isSuccess}
              color="error"
            >
              Delete
            </Button>
          )}
        </Grid>
      </Grid>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        {post.user?.imageUrl && (
          <Avatar
            alt={post.user?.fullName ?? ''}
            src={post.user?.imageUrl}
            sx={{ width: 26, height: 26, mr: 1 }}
          />
        )}
        <Typography variant="body2">
          {post.user?.fullName && <span>{post.user.fullName}</span>} -{' '}
          {new Date(post.createdAt).toLocaleDateString()}
        </Typography>
      </Box>

      <Typography sx={{ my: 2 }}>{post.text}</Typography>
      <Link href={post.url} target="_blank" rel="noopener noreferrer">
        {post.url}
      </Link>

      <Paper variant="outlined" sx={{ p: 5, mt: 5 }}>
        <Typography variant="h4">Raw data</Typography>
        <pre>{JSON.stringify(post, null, 4)}</pre>
      </Paper>
    </div>
  );
}

export default function PostDetailClient({ id }: { id: string }) {
  const postQuery = trpc.post.byId.useQuery({ id });

  if (postQuery.error) {
    return (
      <Typography color="error">
        Error: {postQuery.error.message} (
        {postQuery.error.data?.httpStatus ?? 500})
      </Typography>
    );
  }

  if (postQuery.status !== 'success') {
    return <BackdropLoader open={postQuery.isPending} />;
  }

  return <PostItem post={postQuery.data} />;
}
