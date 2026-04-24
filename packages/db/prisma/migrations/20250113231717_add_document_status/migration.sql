-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "UploadStatus" AS ENUM ('PENDING', 'PROCESSING', 'PROCESSED', 'UNPROCESSED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "uploadStatus" "UploadStatus" NOT NULL DEFAULT 'PENDING';
