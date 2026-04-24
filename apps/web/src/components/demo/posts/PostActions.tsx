import { LocalFireDepartment, Article } from '@mui/icons-material';
import { Typography, Alert, AlertTitle, Stack, Button } from '@mui/material';
import { useCompletion } from '@ai-sdk/react';

import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '~/server/routers/_app';

import { trpc } from '~/utils/trpc';

type RouterOutput = inferRouterOutputs<AppRouter>;
type PostType = RouterOutput['post']['byId'];

interface PostActionsProps {
  post: PostType;
}

const ImpactAssessmentRPC = ({ post }: PostActionsProps) => {
  const impactAssessmentMutation =
    trpc.post.generateImpactAssessment.useMutation();

  if (!post.hasCleanContent) {
    return null;
  }

  if (impactAssessmentMutation.data) {
    return (
      <Alert icon={<LocalFireDepartment fontSize="inherit" />} severity="error">
        <AlertTitle>Normative Impact Assessment</AlertTitle>
        <Typography sx={{ whiteSpace: 'pre-wrap' }}>
          {impactAssessmentMutation.data.impactAssessment}
        </Typography>
        <Typography variant="body2">
          Model: {impactAssessmentMutation.data.debug.model}.
        </Typography>
        <Typography variant="body2">
          Tokens:{' '}
          {(impactAssessmentMutation.data.debug.completion.usage?.inputTokens ??
            0) +
            (impactAssessmentMutation.data.debug.completion.usage
              ?.outputTokens ?? 0)}{' '}
          total (
          {impactAssessmentMutation.data.debug.completion.usage?.inputTokens}{' '}
          for prompt,{' '}
          {impactAssessmentMutation.data.debug.completion.usage?.outputTokens}{' '}
          for completion)
        </Typography>
      </Alert>
    );
  }

  if (impactAssessmentMutation.isError) {
    return <Typography>Error generating assessment</Typography>;
  }

  return (
    <Button
      fullWidth
      size="small"
      variant="outlined"
      onClick={() => {
        impactAssessmentMutation.mutate({ id: post.id });
      }}
      loading={impactAssessmentMutation.isPending}
    >
      Generate Impact Assessment Via Blocking RPC (claude-haiku)
    </Button>
  );
};

const SummaryStream = ({ post }: PostActionsProps) => {
  const { completion, isLoading, complete, error } = useCompletion({
    api: '/api/demo/summary/posts',
    credentials: 'include',
  });

  if (!post.hasCleanContent) {
    return null;
  }

  if (error) {
    return (
      <Typography color="error">
        Summary failed: {error.message ?? 'Unknown error'}
      </Typography>
    );
  }

  if (completion.length > 0 || isLoading) {
    return (
      <Alert icon={<Article fontSize="inherit" />} severity="info">
        <AlertTitle>Summary</AlertTitle>
        <Typography sx={{ whiteSpace: 'pre-wrap' }}>
          {completion || '…'}
        </Typography>
      </Alert>
    );
  }

  return (
    <Button
      size="small"
      variant="outlined"
      fullWidth
      onClick={() => {
        complete(post.id);
      }}
    >
      Generate Summary Via Streaming (claude-haiku)
    </Button>
  );
};

export const PostActions = (props: PostActionsProps) => {
  return (
    <Stack spacing={2}>
      <div>
        <SummaryStream {...props} />
      </div>
      <div>
        <ImpactAssessmentRPC {...props} />
      </div>
    </Stack>
  );
};
