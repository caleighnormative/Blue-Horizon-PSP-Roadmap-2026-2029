'use client';

import { Typography } from '@mui/material';
import Link from 'next/link';

export default function DemoIndexClient() {
  return (
    <div>
      <Typography variant="h1">Demo Applications</Typography>
      <ul>
        <li>
          <Link href="/demo/posts">Posts demo</Link>
          <ul>
            <li>
              Add links to link board, links are scraped and added to database.
            </li>
            <li>
              Content is cleaned (extracted) from scraped HTML and saved to the
              database.
            </li>
            <li>
              Generate an impact assessment of the link using a RPC, via Vercel
              AI SDK and OpenAI. Includes token usage.
            </li>
            <li>
              Generate summary of the link using streaming, via Vercel AI SDK
              and OpenAI.
            </li>
            <li>
              Org level permissions, act as private user or a user within an
              organization.
            </li>
            <li>Cursor based infinite loading.</li>
            <li>
              Full featured form, with validation and unsaved changes warning.
            </li>
            <li>Debug view to view raw query data.</li>
          </ul>
        </li>
        <li>
          <Link href="/demo/documents">Documents demo</Link>
          <ul>
            <li>
              Upload PDFs to S3 via pre-signed URL, and store metadata in the
              database.
            </li>
            <li>Download PDFs from S3 via pre-signed URL.</li>
            <li>Delete PDFs from S3.</li>
            <li>
              Parse PDFs in background job using Upstash Workflow and save to
              database.
            </li>
            <li>
              Generate summary of the document extraction using streaming, via
              Vercel AI SDK and OpenAI.
            </li>
            <li>
              Chat with the document directly using Anthropic&apos;s PDF
              feature.
            </li>
            <li>
              Chat with your documents using OpenAI embeddings and similarity
              search, stored in Postgres.
            </li>
          </ul>
        </li>
        <li>
          <Link href="/demo/rust-chat">Python + Rust Chat demo</Link>
          <ul>
            <li>
              Demonstrates the optional Python (FastAPI) and Rust (Axum) service
              layers working together alongside the Next.js app.
            </li>
            <li>
              Both services are optional — the chat works with either one or
              both running. A disabled offline state is shown when neither is
              available.
            </li>
            <li>
              Rust API: keyword extraction, topic detection, and system prompt
              generation in microseconds (µs). Stats streamed as chips below
              each reply.
            </li>
            <li>
              Python API: sentiment analysis and intent detection in
              milliseconds (ms). Stats streamed as chips below each reply.
            </li>
          </ul>
        </li>
      </ul>
    </div>
  );
}
