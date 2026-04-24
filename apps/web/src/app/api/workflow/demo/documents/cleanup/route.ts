import { serve } from '@upstash/workflow/nextjs';

import { createCaller } from '~/server/routers/_app';
import courier from '~/server/lib/courier';
import { env } from '~/server/env';

// This endpoint is called from QStash schedules — no user session exists.
// Auth context is constructed manually with userId: null.
export const { POST } = serve(async (context) => {
  const result = await context.run('cleanup-documents', async () => {
    const caller = createCaller({
      auth: { userId: null, orgId: null, orgRole: null } as never,
      req: undefined,
    });

    const staleDocuments = await caller.document._cleanupStaleDocuments({
      secretKey: env.QSTASH_NEXT_SIGNING_KEY ?? '',
    });
    return { staleDocuments };
  });

  await context.run('send-notifications', async () => {
    if (courier) {
      await Promise.all(
        result.staleDocuments.map(async (doc) => {
          if (!doc.userId) return;

          try {
            await courier!.send.message({
              message: {
                to: { user_id: doc.userId },
                content: {
                  title: 'Document Processing Failed',
                  body: 'Your document, {{filename}}, could not be processed. The file may be corrupted or unsupported.',
                  version: '2020-01-01',
                },
                data: {
                  documentId: doc.id,
                  filename: doc.filename,
                },
                routing: {
                  method: 'single',
                  channels: ['inbox'],
                },
              },
            });
          } catch (error) {
            console.error('Error sending notification:', error);
          }
        }),
      );
    }
  });
});
