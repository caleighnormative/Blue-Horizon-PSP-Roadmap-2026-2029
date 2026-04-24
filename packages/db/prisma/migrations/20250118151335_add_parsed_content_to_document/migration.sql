-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "parsedContent" JSONB;

CREATE EXTENSION IF NOT EXISTS vector;