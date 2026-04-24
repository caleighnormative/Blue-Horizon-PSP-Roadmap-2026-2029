import { S3Client } from '@aws-sdk/client-s3';

const s3client = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  // AWS SDK v3.1011+ defaults to adding checksums to presigned URLs.
  // Browsers don't calculate CRC32, so opt out of automatic checksum addition.
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});

export { s3client };
