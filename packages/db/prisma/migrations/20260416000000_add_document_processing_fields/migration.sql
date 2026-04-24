-- AlterEnum: add FAILED value for Python task queue error state
ALTER TYPE "UploadStatus" ADD VALUE 'FAILED';

-- AlterTable: add failureReason and processedAt for task queue result tracking
ALTER TABLE "Document" ADD COLUMN "failureReason" TEXT,
ADD COLUMN "processedAt" TIMESTAMP(3);
