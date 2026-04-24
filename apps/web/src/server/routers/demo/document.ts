import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import pdfParse from 'pdf-parse';
import * as Sentry from '@sentry/node';
import { embedMany } from 'ai';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

import { embeddingModel } from '~/server/lib/ai';
import { ensureLocalUser } from '~/server/lib/ensure-local-user';
import { prisma, type Prisma } from '~/server/prisma';
import { s3client } from '~/server/lib/aws';
import { workflowClient } from '~/server/lib/upstash';
import { env } from '~/server/env';

import { router, protectedProcedure, publicProcedure } from '../../trpc';

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1024,
  chunkOverlap: 128,
});

export const defaultDocumentSelect = {
  id: true,
  userId: true,
  orgId: true,
  title: true,
  filename: true,
  filesize: true,
  mimeType: true,
  key: true,
  uploadStatus: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      fullName: true,
      imageUrl: true,
    },
  },
} satisfies Prisma.DocumentSelect;

export const documentRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).nullish(),
        cursor: z.string().nullish(),
      }),
    )
    .query(async ({ input, ctx }) => {
      const limit = input.limit ?? 50;
      const { cursor } = input;

      const findWhere = {
        ...(ctx.auth.orgId
          ? { orgId: ctx.auth.orgId }
          : { userId: ctx.auth.userId, orgId: null }),
      };

      const items = await prisma.document.findMany({
        select: defaultDocumentSelect,
        take: limit + 1,
        where: findWhere,
        cursor: cursor
          ? {
              id: cursor,
            }
          : undefined,
        orderBy: {
          createdAt: 'desc',
        },
      });

      let nextCursor: typeof cursor | undefined = undefined;
      if (items.length > limit) {
        const nextItem = items.pop()!;
        nextCursor = nextItem.id;
      }

      return {
        items: items,
        nextCursor,
      };
    }),

  createUploadUrl: protectedProcedure
    .input(
      z.object({
        filename: z.string(),
        filesize: z.number().max(10 * 1024 * 1024), // 10MB max
        mimeType: z.string().refine((val) => val === 'application/pdf', {
          message: 'Only PDF files are allowed',
        }),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      await ensureLocalUser(ctx.auth.userId);

      const id = crypto.randomUUID();
      const key = `documents/${process.env.AWS_BUCKET_ENV_NAME}/${ctx.auth.userId}/${ctx.auth.orgId ?? 'personal'}/${id}/${input.filename}`;

      const command = new PutObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME!,
        Key: key,
        ContentType: input.mimeType,
      });

      const signedUrl = await getSignedUrl(s3client, command, {
        expiresIn: 3600,
      });

      const document = await prisma.document.create({
        data: {
          id,
          title: input.filename,
          filename: input.filename,
          filesize: input.filesize,
          mimeType: input.mimeType,
          key,
          userId: ctx.auth.userId,
          orgId: ctx.auth.orgId,
        },
        select: defaultDocumentSelect,
      });

      return {
        uploadUrl: signedUrl,
        document,
      };
    }),

  delete: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const { id } = input;

      const document = await prisma.document.findUnique({
        where: { id },
        select: { userId: true, orgId: true, key: true },
      });

      if (!document) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No document with id '${id}'`,
        });
      }

      const isOwner = document.userId === ctx.auth.userId;
      const isOrgAdmin =
        document.orgId !== null &&
        document.orgId === ctx.auth.orgId &&
        ctx.auth.orgRole === 'org:admin';

      if (!isOwner && !isOrgAdmin) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }

      try {
        await s3client.send(
          new DeleteObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME!,
            Key: document.key,
          }),
        );
      } catch (error) {
        console.error('Failed to delete file from S3:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete file from storage',
        });
      }

      await prisma.document.delete({
        where: { id },
      });

      return { success: true };
    }),

  byId: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .query(async ({ input, ctx }) => {
      const { id } = input;

      const document = await prisma.document.findUnique({
        where: { id },
        select: defaultDocumentSelect,
      });

      if (!document) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No document with id '${id}'`,
        });
      }

      if (
        document.userId !== ctx.auth.userId &&
        document.orgId !== ctx.auth.orgId
      ) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }

      return document;
    }),

  createDownloadUrl: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const document = await prisma.document.findUnique({
        where: { id: input.id },
        select: {
          key: true,
          userId: true,
          orgId: true,
          filename: true,
        },
      });

      if (!document) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No document with id '${input.id}'`,
        });
      }

      if (
        document.userId !== ctx.auth.userId &&
        document.orgId !== ctx.auth.orgId
      ) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }

      const command = new GetObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME!,
        Key: document.key,
        ResponseContentDisposition: `attachment; filename="${document.filename}"`,
      });

      const signedUrl = await getSignedUrl(s3client, command, {
        expiresIn: 3600, // URL expires in 1 hour
      });

      return { downloadUrl: signedUrl };
    }),

  // Prevents zombie uploads, where they are created in the database but error when uploading to pre-signed URL
  confirmUpload: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const document = await prisma.document.findUnique({
        where: { id: input.id },
        select: { key: true, userId: true, uploadStatus: true },
      });

      if (!document) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No document with id '${input.id}'`,
        });
      }

      if (document.userId !== ctx.auth.userId) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
      }

      // Check if file exists in S3
      try {
        await s3client.send(
          new HeadObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME!,
            Key: document.key,
          }),
        );

        // Update status to PROCESSING
        await prisma.document.update({
          where: { id: input.id },
          data: { uploadStatus: 'PROCESSING' },
        });

        if (workflowClient) {
          const baseUrl =
            process.env.UPSTASH_WORKFLOW_URL ??
            `https://${ctx.req?.headers.get('host')}`;
          await workflowClient.trigger({
            url: `${baseUrl}/api/workflow/demo/documents/process`,
            body: {
              id: input.id,
            },
            headers: {
              authorization: `Bearer ${await ctx.auth.getToken()}`,
              'Content-Type': 'application/json',
            },
          });
        }
      } catch (error) {
        console.error('Upload verification failed', error);

        // Only delete the document record if S3 definitively says the object
        // doesn't exist (404). For other errors (e.g. 403 IAM permissions),
        // the file likely uploaded successfully — don't delete it.
        const isNotFound =
          error instanceof Error &&
          ('name' in error
            ? error.name === 'NotFound' || error.name === 'NoSuchKey'
            : false);

        if (isNotFound) {
          await prisma.document.delete({ where: { id: input.id } });
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'File upload failed or file not found in storage',
          });
        }

        // For non-404 errors, proceed — mark as PROCESSING and let the
        // workflow determine the actual state.
        await prisma.document.update({
          where: { id: input.id },
          data: { uploadStatus: 'PROCESSING' },
        });

        if (workflowClient) {
          const baseUrl =
            process.env.UPSTASH_WORKFLOW_URL ??
            `https://${ctx.req?.headers.get('host')}`;
          await workflowClient.trigger({
            url: `${baseUrl}/api/workflow/demo/documents/process`,
            body: { id: input.id },
            headers: {
              authorization: `Bearer ${await ctx.auth.getToken()}`,
              'Content-Type': 'application/json',
            },
          });
        }
      }

      return { success: true };
    }),

  _processDocument: protectedProcedure
    .input(
      z.object({
        id: z.string(),
      }),
    )
    .mutation(async ({ input }) => {
      const document = await prisma.document.findUnique({
        where: { id: input.id },
        select: {
          key: true,
          filename: true,
          userId: true,
          orgId: true,
        },
      });

      if (!document) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `No document with id '${input.id}'`,
        });
      }

      try {
        // Get file from S3
        const command = new GetObjectCommand({
          Bucket: process.env.AWS_BUCKET_NAME!,
          Key: document.key,
        });

        const response = await s3client.send(command);

        let data;

        // Handler for parsing PDF is separate from the main try/catch
        try {
          const pdfBuffer = await response.Body?.transformToByteArray();

          if (!pdfBuffer) {
            throw new Error('Could not read PDF file');
          }

          // Parse PDF
          const parsed = await pdfParse(Buffer.from(pdfBuffer));
          data = { text: parsed.text, metadata: parsed.info };

          if (process.env.OPENAI_API_KEY) {
            // Chunk the text
            const chunks = await splitter.splitText(data.text);

            // Generate embeddings for each chunk
            const { embeddings } = await embedMany({
              model: embeddingModel,
              values: chunks,
            });

            await prisma.$transaction(
              chunks.map((chunk, index) => {
                const embeddingArray = embeddings[index];
                return prisma.$executeRawUnsafe(
                  `INSERT INTO "DocumentChunk" ("id", "documentId", "userId", "orgId", "content", "embedding", "createdAt", "updatedAt")
                VALUES ($1, $2, $3, $4, $5, $6::vector, NOW(), NOW())`,
                  crypto.randomUUID(),
                  input.id,
                  document.userId,
                  document.orgId,
                  chunk,
                  embeddingArray,
                );
              }),
            );
          }
        } catch (error) {
          console.error(
            'Failed to parse PDF document or generate embeddings',
            error,
          );
          Sentry.captureException(error, {
            extra: {
              documentId: input.id,
              message: 'Failed to parse PDF document or generate embeddings',
            },
          });

          // Mark as UNPROCESSED if parsing fails
          await prisma.document.update({
            where: { id: input.id },
            data: {
              uploadStatus: 'UNPROCESSED',
            },
          });

          return { uploadStatus: 'UNPROCESSED', filename: document.filename };
        }

        // Update document with parsed data and mark as PROCESSED
        await prisma.document.update({
          where: { id: input.id },
          data: {
            uploadStatus: 'PROCESSED',
            content: data.text,
            parsedContent: {
              text: data.text,
              metadata: data.metadata,
            },
          },
        });

        return { uploadStatus: 'PROCESSED', filename: document.filename };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update document status',
          cause: error,
        });
      }
    }),

  _cleanupStaleDocuments: publicProcedure
    .input(
      z.object({
        secretKey: z.string(),
      }),
    )
    .mutation(async ({ input }) => {
      // Verify secret key
      if (input.secretKey !== env.QSTASH_NEXT_SIGNING_KEY) {
        throw new TRPCError({
          code: 'UNAUTHORIZED',
          message: 'Invalid key',
        });
      }

      // Find documents older than 2 hours that aren't PROCESSED
      const staleDocuments = await prisma.document.findMany({
        where: {
          createdAt: {
            lte: new Date(Date.now() - 1 * 60 * 60 * 1000), // At least 2 hours ago
          },
          uploadStatus: {
            not: 'PROCESSED',
          },
        },
        select: {
          id: true,
          userId: true,
          filename: true,
          uploadStatus: true,
        },
      });

      // Update documents to UNPROCESSED
      await Promise.all(
        staleDocuments.map((doc) =>
          prisma.document.update({
            where: { id: doc.id },
            data: { uploadStatus: 'UNPROCESSED' },
          }),
        ),
      );

      return staleDocuments;
    }),
});
