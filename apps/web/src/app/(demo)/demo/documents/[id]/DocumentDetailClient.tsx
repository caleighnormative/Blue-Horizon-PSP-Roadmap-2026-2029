'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Grid, Box, Paper, Typography, Button } from '@mui/material';
import { Delete } from '@mui/icons-material';
import { useOrganization, useUser } from '@clerk/nextjs';

import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '~/server/routers/_app';

import { trpc } from '~/utils/trpc';
import BackdropLoader from '~/components/BackdropLoader';

type RouterOutput = inferRouterOutputs<AppRouter>;
type DocumentType = RouterOutput['document']['byId'];

const DocumentItem = ({ document }: { document: DocumentType }) => {
  const router = useRouter();
  const utils = trpc.useUtils();
  const { user } = useUser();
  const { organization, membership } = useOrganization();

  const canDeleteDocument = (doc: typeof document) => {
    return (
      doc.userId === user?.id ||
      (doc.orgId === organization?.id && membership?.role === 'org:admin')
    );
  };

  const deleteDocument = trpc.document.delete.useMutation({
    async onSuccess() {
      await utils.document.list.invalidate();
      router.push('/demo/documents');
    },
  });

  const handleDelete = () => {
    if (
      window.confirm(
        'Are you sure you want to delete this document? The file will be deleted permanently.',
      )
    ) {
      deleteDocument.mutate({ id: document.id });
    }
  };

  return (
    <div>
      <Box sx={{ mb: 3 }}>
        <Link href="./">Back</Link>
      </Box>
      <Grid
        container
        sx={{
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Grid>
          <Typography variant="h2" component="h1" gutterBottom>
            {document.title}
          </Typography>
        </Grid>
        <Grid>
          {canDeleteDocument(document) && (
            <Button
              variant="contained"
              color="error"
              endIcon={<Delete />}
              onClick={handleDelete}
              size="small"
              loading={deleteDocument.isPending || deleteDocument.isSuccess}
            >
              Delete
            </Button>
          )}
        </Grid>
      </Grid>

      <Paper variant="outlined" sx={{ p: 5, mt: 5 }}>
        <Typography variant="h4">Raw data</Typography>
        <pre>{JSON.stringify(document, null, 4)}</pre>
      </Paper>
    </div>
  );
};

export default function DocumentDetailClient({ id }: { id: string }) {
  const documentQuery = trpc.document.byId.useQuery({ id });

  if (documentQuery.error) {
    return (
      <Typography color="error">
        Error: {documentQuery.error.message} (
        {documentQuery.error.data?.httpStatus ?? 500})
      </Typography>
    );
  }

  if (documentQuery.status !== 'success') {
    return <BackdropLoader open={documentQuery.isPending} />;
  }

  return <DocumentItem document={documentQuery.data} />;
}
