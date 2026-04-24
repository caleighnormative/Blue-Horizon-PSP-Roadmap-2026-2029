import { serve } from '@upstash/workflow/nextjs';
import { auth } from '@clerk/nextjs/server';

import { createCaller } from '~/server/routers/_app';
import courier from '~/server/lib/courier';

export const { POST } = serve(async (context) => {
  const authResult = await auth();

  if (!authResult.userId) {
    throw new Error('Unauthorized');
  }

  const result = await context.run('process-pdf', async () => {
    const { id } = context.requestPayload as { id: string };

    if (!id) {
      throw new Error('No document id provided');
    }

    const caller = createCaller({ auth: authResult, req: undefined });
    const data = await caller.document._processDocument({ id });
    return { data };
  });

  await context.run('send-notification', async () => {
    if (courier) {
      const { id } = context.requestPayload as { id: string };

      try {
        const { requestId } = await courier.send.message({
          message: {
            to: { user_id: authResult.userId },
            content: {
              title: 'Document Processed',
              body:
                result.data.uploadStatus === 'PROCESSED'
                  ? 'Your document, {{filename}}, has been successfully processed.'
                  : 'Your document, {{filename}}, could not be processed. The file may be corrupted or unsupported.',
              version: '2020-01-01',
            },
            data: {
              documentId: id,
              filename: result.data.filename,
            },
            routing: {
              method: 'single',
              channels: ['inbox'],
            },
          },
        });

        return requestId;
      } catch (error) {
        console.error('Error sending notification:', error);
      }
    }
  });
});
