import { Chip } from '@mui/material';

const DocumentStatusChip = ({ status }: { status: string }) => {
  const parsedStatus = {
    PROCESSED: {
      color: 'success',
      text: 'READY',
    },
    UNPROCESSED: {
      color: 'error',
      text: 'COULD NOT PROCESS',
    },
    PROCESSING: {
      color: 'info',
      text: 'PROCESSING',
    },
    PENDING: {
      color: 'warning',
      text: 'PENDING',
    },
  };

  const currentStatus = parsedStatus[status as keyof typeof parsedStatus];

  if (!currentStatus) {
    return null;
  }
  return (
    <Chip
      size="small"
      label={currentStatus.text}
      color={currentStatus.color as 'success' | 'error' | 'info' | 'warning'}
    />
  );
};

export default DocumentStatusChip;
