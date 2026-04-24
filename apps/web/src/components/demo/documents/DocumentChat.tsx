import { useState } from 'react';
import { Dialog, DialogContent, IconButton, Button } from '@mui/material';
import { Close } from '@mui/icons-material';

import type { RouterOutput } from '~/utils/trpc';

import Chat from '~/components/demo/Chat';
import claude from '~/assets/claude.svg';

interface DocumentChatProps {
  document: RouterOutput['document']['list']['items'][0];
}

const DocumentChat = ({ document }: DocumentChatProps) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleOpenDialog = () => setIsDialogOpen(true);
  const handleCloseDialog = () => setIsDialogOpen(false);

  if (document.uploadStatus !== 'PROCESSED') {
    return null;
  }

  return (
    <>
      <Button
        fullWidth
        size="small"
        variant="outlined"
        onClick={handleOpenDialog}
      >
        Chat with PDF using Claude 3.5 Sonnet
      </Button>

      <Dialog
        open={isDialogOpen}
        onClose={handleCloseDialog}
        aria-labelledby="chat-dialog-title"
        fullWidth
        maxWidth="sm"
      >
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
        <DialogContent>
          <Chat
            title={`Chat with "${document.title}"`}
            subtitle="Using Anthropic's Claude 3.5 Sonnet PDF Feature"
            apiEndpoint="/api/demo/chat/documents"
            iconSrc={claude}
            iconAlt="Claude AI"
            body={{ documentId: document.id }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DocumentChat;
