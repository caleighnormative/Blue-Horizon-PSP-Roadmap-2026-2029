import { Article } from '@mui/icons-material';
import { Typography, Alert, AlertTitle, Stack, Button } from '@mui/material';
import { useCompletion } from '@ai-sdk/react';

import type { RouterOutput } from '~/utils/trpc';

interface DocumentActionsProps {
  document: RouterOutput['document']['list']['items'][0];
}

const SummaryStream = ({ document }: DocumentActionsProps) => {
  const { completion, isLoading, complete, error } = useCompletion({
    api: '/api/demo/summary/documents',
    credentials: 'include',
  });

  if (document.uploadStatus !== 'PROCESSED') {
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
        complete(document.id);
      }}
    >
      Generate Summary of Parsed Data Using claude-haiku
    </Button>
  );
};

export const DocumentActions = (props: DocumentActionsProps) => {
  return (
    <Stack spacing={2}>
      <div>
        <SummaryStream {...props} />
      </div>
    </Stack>
  );
};
