'use client';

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
import { yellow, indigo } from '@mui/material/colors';
import { AddLink, PrivacyTip, Close, Download } from '@mui/icons-material';
import { useOrganization, useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';

import { Form, useZodForm } from '~/components/Form';
import { trpc } from '~/utils/trpc';
import { getSharingPrivacyMessage } from '~/utils/demo/posts.client';
import BackdropLoader from '~/components/BackdropLoader';
import DocumentStatusChip from '~/components/demo/documents/DocumentStatusChip';
import { DocumentActions } from '~/components/demo/documents/DocumentActions';
import DocumentChat from '~/components/demo/documents/DocumentChat';
import DocumentVectorChat from '~/components/demo/documents/DocumentVectorChat';
import DocumentQuiz from '~/components/demo/documents/DocumentQuiz';
import { sendAnalyticsEvent } from '~/lib/analytics';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const addDocumentSchemaValidation = z.object({
  file: z
    .custom<File>()
    .refine((file) => file instanceof File, 'Please select a file')
    .refine(
      (file) => file.size <= MAX_FILE_SIZE,
      'File size must be less than 10MB',
    )
    .refine(
      (file) => file.type === 'application/pdf',
      'Only PDF files are allowed',
    ),
});

type AddDocumentInput = z.infer<typeof addDocumentSchemaValidation>;

type Props = {
  enableAi: boolean;
};

export default function DocumentsListClient({ enableAi }: Props) {
  const utils = trpc.useUtils();
  const user = useUser();
  const organization = useOrganization();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleOpenDialog = () => setIsDialogOpen(true);
  const handleCloseDialog = () => {
    setIsDialogOpen(false);
  };

  const documentsQuery = trpc.document.list.useInfiniteQuery(
    {
      limit: 5,
    },
    {
      getNextPageParam(lastPage) {
        return lastPage.nextCursor;
      },
      refetchInterval: 60000,
    },
  );

  const uploadMutation = useMutation({
    mutationFn: async ({
      url,
      file,
      documentId,
    }: {
      url: string;
      file: File;
      documentId: string;
    }) => {
      const response = await fetch(url, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      await utils.client.document.confirmUpload.mutate({ id: documentId });

      return response;
    },
    onSuccess: () => {
      utils.document.list.invalidate();
      handleCloseDialog();
    },
    onError: (error) => {
      console.error('Upload or confirmation failed:', error);
    },
  });

  const hasDocuments =
    documentsQuery.data?.pages.length &&
    documentsQuery.data.pages[0].items.length > 0;

  const createUploadUrl = trpc.document.createUploadUrl.useMutation({
    async onSuccess(data) {
      if (!form.getValues('file')) return;

      uploadMutation.mutate({
        url: data.uploadUrl,
        file: form.getValues('file'),
        documentId: data.document.id,
      });
    },
  });

  const createDownloadUrl = trpc.document.createDownloadUrl.useMutation();

  const form = useZodForm({
    schema: addDocumentSchemaValidation,
    defaultValues: {
      file: undefined,
    },
    navigationGuardEnabled: isDialogOpen,
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      form.setValue('file', file);
    }
  };

  const handleUpload = async (values: AddDocumentInput) => {
    const file = values.file;

    createUploadUrl.mutate({
      filename: file.name,
      filesize: file.size,
      mimeType: file.type,
    });
  };

  return (
    <div>
      <div>
        <Dialog
          open={isDialogOpen}
          onClose={handleCloseDialog}
          aria-labelledby="alert-dialog-title"
          fullWidth
        >
          <DialogTitle id="alert-dialog-title">Upload a Document</DialogTitle>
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
          <Form form={form} handleSubmit={handleUpload}>
            <DialogContent>
              <Box>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileSelect}
                  style={{ display: 'none' }}
                  id="file-input"
                />
                <label htmlFor="file-input">
                  <Button
                    variant="outlined"
                    component="span"
                    fullWidth
                    sx={{ mb: 2 }}
                  >
                    Select PDF File
                  </Button>
                </label>
                {form.watch('file') && (
                  <Typography variant="body2" sx={{ mb: 2 }}>
                    Selected: {form.watch('file').name}
                  </Typography>
                )}
                {form.formState.errors.file && (
                  <Typography color="error" sx={{ mb: 2 }}>
                    {form.formState.errors.file.message}
                  </Typography>
                )}
              </Box>
              {(createUploadUrl.error ?? uploadMutation.error) && (
                <Typography color="error" sx={{ mt: 1 }}>
                  {createUploadUrl.error?.message ??
                    uploadMutation.error?.message ??
                    'Failed to upload file. Please try again.'}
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
                loading={createUploadUrl.isPending || uploadMutation.isPending}
              >
                Upload
              </Button>
            </DialogActions>
          </Form>
        </Dialog>

        <Grid container spacing={3}>
          <Grid size="grow">
            <Typography variant="h3" component="h1" gutterBottom>
              {organization.organization?.name ?? user.user?.fullName}&apos;s
              Documents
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
        {!hasDocuments && (
          <p>Nothing to see here yet, add a document to get started.</p>
        )}
        {enableAi && !organization.organization?.id && hasDocuments && (
          <Card variant="outlined" sx={{ backgroundColor: indigo[50], my: 2 }}>
            <CardContent>
              <DocumentVectorChat />
            </CardContent>
          </Card>
        )}
        <br />

        <BackdropLoader open={documentsQuery.isPending} />

        <Stack spacing={3}>
          {documentsQuery.data?.pages.map((page, index) => (
            <Fragment key={page.items[0]?.id ?? index}>
              {page.items.map((document) => (
                <Card
                  variant="outlined"
                  sx={
                    document.id === createUploadUrl.data?.document.id
                      ? { backgroundColor: yellow[50] }
                      : null
                  }
                  key={document.id}
                >
                  <CardContent>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        mb: 1,
                      }}
                    >
                      <Typography variant="h6" component="h2">
                        {document.title}
                      </Typography>
                      <DocumentStatusChip status={document.uploadStatus} />
                    </Box>
                    {organization.organization?.id && (
                      <>
                        {enableAi ? (
                          <Box sx={{ mt: 2, maxWidth: '450px' }}>
                            <DocumentActions document={document} />
                          </Box>
                        ) : (
                          <Alert severity="info">
                            Add <code>ANTHROPIC_API_KEY</code> to enable the
                            streaming document summary.
                          </Alert>
                        )}
                        {enableAi ? (
                          <Box sx={{ mt: 2, maxWidth: '450px' }}>
                            <DocumentQuiz document={document} />
                          </Box>
                        ) : (
                          <Alert severity="info">
                            Add <code>ANTHROPIC_API_KEY</code> to enable the
                            document quiz.
                          </Alert>
                        )}
                        {enableAi ? (
                          <Box sx={{ mt: 2, maxWidth: '450px' }}>
                            <DocumentChat document={document} />
                          </Box>
                        ) : (
                          <Alert severity="info">
                            Add Anthropic API key to enable more features
                          </Alert>
                        )}
                      </>
                    )}
                  </CardContent>
                  <Divider />
                  <Grid
                    display="flex"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ p: 2 }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      {document.user?.imageUrl && (
                        <Avatar
                          alt={document.user?.fullName ?? ''}
                          src={document.user?.imageUrl}
                          sx={{ width: 26, height: 26, mr: 1 }}
                        />
                      )}
                      <Typography variant="body2">
                        {document.user?.fullName && (
                          <span>{document.user.fullName}</span>
                        )}{' '}
                        - {new Date(document.createdAt).toLocaleDateString()}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Download />}
                        onClick={async () => {
                          try {
                            const { downloadUrl } =
                              await createDownloadUrl.mutateAsync({
                                id: document.id,
                              });
                            sendAnalyticsEvent('download_document');
                            window.open(downloadUrl, '_blank');
                          } catch (error) {
                            console.error('Download failed:', error);
                          }
                        }}
                        loading={
                          createDownloadUrl.isPending &&
                          createDownloadUrl.variables?.id === document.id
                        }
                      >
                        Download
                      </Button>
                      <Button
                        component={Link}
                        href={`/demo/documents/${document.id}`}
                        size="small"
                        variant="outlined"
                      >
                        View / Debug
                      </Button>
                    </Stack>
                  </Grid>
                </Card>
              ))}
            </Fragment>
          ))}
        </Stack>
      </div>
    </div>
  );
}
