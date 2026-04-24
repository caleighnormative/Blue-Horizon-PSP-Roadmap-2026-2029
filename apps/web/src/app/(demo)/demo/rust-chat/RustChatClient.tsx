'use client';

import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { keyframes } from '@emotion/react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import Image from 'next/image';
import Link from 'next/link';
import Markdown from 'react-markdown';

import type { ServiceStats } from '~/app/api/demo/rust-chat/route';

import claude from '~/assets/claude.svg';
import styles from '~/components/demo/Chat.module.scss';

interface Props {
  rustAvailable: boolean;
  pythonAvailable: boolean;
}

function ServiceBadge({
  label,
  available,
}: {
  label: string;
  available: boolean;
}) {
  return (
    <Chip
      label={label}
      size="small"
      color={available ? 'success' : 'default'}
      variant={available ? 'filled' : 'outlined'}
      sx={{ opacity: available ? 1 : 0.5 }}
    />
  );
}

function OfflineState({
  rustOffline,
  pythonOffline,
}: {
  rustOffline: boolean;
  pythonOffline: boolean;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 4,
        mt: 3,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        opacity: 0.7,
      }}
    >
      <Stack direction="row" spacing={1}>
        {rustOffline && <Chip label="Rust API Offline" color="error" />}
        {pythonOffline && <Chip label="Python API Offline" color="error" />}
      </Stack>
      <Typography variant="body1" color="text.secondary" textAlign="center">
        This demo requires at least one service to be running.
      </Typography>

      {rustOffline && (
        <Box sx={{ width: '100%' }}>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 1, fontWeight: 600 }}
          >
            Rust API setup:
          </Typography>
          <Box
            component="pre"
            sx={{
              backgroundColor: 'grey.100',
              borderRadius: 1,
              p: 2,
              fontSize: '0.8rem',
              overflowX: 'auto',
            }}
          >
            {`# From apps/rust-api/
DATABASE_URL=... INTERNAL_API_KEY=dev-secret cargo run

# In apps/web/.env
RUST_API_URL=http://localhost:8001
INTERNAL_API_KEY=dev-secret`}
          </Box>
        </Box>
      )}

      {pythonOffline && (
        <Box sx={{ width: '100%' }}>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 1, fontWeight: 600 }}
          >
            Python API setup:
          </Typography>
          <Box
            component="pre"
            sx={{
              backgroundColor: 'grey.100',
              borderRadius: 1,
              p: 2,
              fontSize: '0.8rem',
              overflowX: 'auto',
            }}
          >
            {`# From apps/api/
uv run uvicorn app.main:app --reload

# In apps/web/.env
PYTHON_API_URL=http://localhost:8000
INTERNAL_API_KEY=dev-secret`}
          </Box>
        </Box>
      )}

      <Stack direction="row" spacing={2} sx={{ mt: 1, width: '100%' }}>
        <TextField
          placeholder="Ask something…"
          fullWidth
          disabled
          sx={{ backgroundColor: 'white' }}
        />
        <Button variant="contained" disabled>
          Send
        </Button>
      </Stack>
    </Paper>
  );
}

const dotBounce = keyframes`
  0%, 80%, 100% { transform: translateY(0); opacity: 0.3; }
  40%           { transform: translateY(-6px); opacity: 1; }
`;

function TypingIndicator() {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        px: 1.5,
        py: 1,
      }}
    >
      {[0, 1, 2].map((i) => (
        <Box
          key={i}
          sx={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            backgroundColor: 'text.disabled',
            animation: `${dotBounce} 1.2s ease-in-out ${i * 0.15}s infinite`,
          }}
        />
      ))}
    </Box>
  );
}

const SENTIMENT_COLOR: Record<string, 'success' | 'error' | 'default'> = {
  positive: 'success',
  negative: 'error',
  neutral: 'default',
};

const INTENT_COLOR: Record<string, 'info' | 'warning' | 'default'> = {
  question: 'info',
  request: 'warning',
  statement: 'default',
};

export default function RustChatClient({
  rustAvailable,
  pythonAvailable,
}: Props) {
  const [input, setInput] = useState('');
  const { status, messages, sendMessage, error } = useChat({
    transport: new DefaultChatTransport({ api: '/api/demo/rust-chat' }),
  });

  const isLoading = status === 'submitted' || status === 'streaming';
  const neitherAvailable = !rustAvailable && !pythonAvailable;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input;
    setInput('');
    await sendMessage({ text });
  };

  return (
    <div>
      <Box sx={{ mb: 3 }}>
        <Link href="/demo">Back</Link>
      </Box>

      <Typography variant="h1" gutterBottom>
        Python + Rust Chat
      </Typography>

      <Typography variant="body1" sx={{ mb: 1 }}>
        Demonstrates the optional <strong>Python API</strong> (FastAPI) and{' '}
        <strong>Rust API</strong> (Axum) layers working alongside the Next.js
        app. Each message is enriched by whichever services are running — Python
        adds sentiment and intent detection (ms), Rust adds keyword extraction,
        topic detection, and a tailored system prompt (µs). Run one or both to
        see their stats streamed below each reply.
      </Typography>

      <Stack direction="row" spacing={1} sx={{ mb: 3 }}>
        <ServiceBadge label="Rust API" available={rustAvailable} />
        <ServiceBadge label="Python API" available={pythonAvailable} />
      </Stack>

      {neitherAvailable ? (
        <OfflineState rustOffline={true} pythonOffline={true} />
      ) : (
        <Paper elevation={0} sx={{ backgroundColor: 'transparent' }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              An error occurred while chatting. Please try again.
            </Alert>
          )}

          <Box className={styles.chatContainer}>
            <div>
              {messages.map((m) => {
                const serviceStatsPart = m.parts?.find(
                  (
                    p,
                  ): p is { type: 'data-service-stats'; data: ServiceStats } =>
                    p.type === 'data-service-stats',
                );
                const rustStatsPart = serviceStatsPart?.data.rust ?? null;
                const pythonStatsPart = serviceStatsPart?.data.python ?? null;

                return (
                  <div key={m.id}>
                    <div
                      className={`${styles.message} ${
                        m.role === 'user'
                          ? styles.userMessage
                          : styles.aiMessage
                      }`}
                    >
                      {m.role === 'assistant' && (
                        <Image
                          src={claude as string}
                          alt="Claude"
                          width={24}
                          height={24}
                          className={styles.aiIcon}
                        />
                      )}
                      <Markdown>
                        {m.parts
                          ?.filter((p) => p.type === 'text')
                          .map((p) => ('text' in p ? p.text : ''))
                          .join('') ?? ''}
                      </Markdown>
                    </div>

                    {m.role === 'assistant' &&
                      (rustStatsPart ?? pythonStatsPart) && (
                        <Box sx={{ mb: 2, pl: 1 }}>
                          {pythonStatsPart && (
                            <Stack
                              direction="row"
                              spacing={1}
                              flexWrap="wrap"
                              useFlexGap
                              sx={{ mb: 0.5 }}
                            >
                              <Tooltip title="Sentiment detected by Python">
                                <Chip
                                  label={`sentiment: ${pythonStatsPart.sentiment}`}
                                  size="small"
                                  color={
                                    SENTIMENT_COLOR[
                                      pythonStatsPart.sentiment
                                    ] ?? 'default'
                                  }
                                  variant="outlined"
                                />
                              </Tooltip>
                              <Tooltip title="Intent detected by Python">
                                <Chip
                                  label={`intent: ${pythonStatsPart.intent}`}
                                  size="small"
                                  color={
                                    INTENT_COLOR[pythonStatsPart.intent] ??
                                    'default'
                                  }
                                  variant="outlined"
                                />
                              </Tooltip>
                              <Tooltip title="Python processing time (sentiment + intent detection)">
                                <Chip
                                  label={`${pythonStatsPart.processing_ms} ms`}
                                  size="small"
                                  variant="outlined"
                                />
                              </Tooltip>
                              <Chip
                                label="Python"
                                size="small"
                                color="secondary"
                                variant="outlined"
                              />
                            </Stack>
                          )}

                          {rustStatsPart && (
                            <Stack
                              direction="row"
                              spacing={1}
                              flexWrap="wrap"
                              useFlexGap
                            >
                              <Tooltip title="Topic detected by Rust">
                                <Chip
                                  label={`topic: ${rustStatsPart.topic}`}
                                  size="small"
                                  color="primary"
                                  variant="outlined"
                                />
                              </Tooltip>
                              {rustStatsPart.keywords.map((kw) => (
                                <Chip
                                  key={kw}
                                  label={kw}
                                  size="small"
                                  variant="outlined"
                                />
                              ))}
                              <Tooltip title="Rust processing time (keyword extraction + topic detection + system prompt generation)">
                                <Chip
                                  label={`${rustStatsPart.processing_us} µs`}
                                  size="small"
                                  color="success"
                                  variant="outlined"
                                />
                              </Tooltip>
                              <Chip
                                label="Rust"
                                size="small"
                                color="primary"
                                variant="outlined"
                              />
                            </Stack>
                          )}
                        </Box>
                      )}
                  </div>
                );
              })}
              {status === 'submitted' && (
                <div className={`${styles.message} ${styles.aiMessage}`}>
                  <Image
                    src={claude as string}
                    alt="Claude"
                    width={24}
                    height={24}
                    className={styles.aiIcon}
                  />
                  <TypingIndicator />
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit}>
              <Stack direction="row" spacing={2}>
                <TextField
                  value={input}
                  placeholder="Ask something…"
                  onChange={(e) => setInput(e.target.value)}
                  fullWidth
                  disabled={isLoading}
                  error={!!error}
                  sx={{ backgroundColor: 'white' }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  loading={isLoading}
                  disabled={!input.trim()}
                >
                  Send
                </Button>
              </Stack>
            </form>
          </Box>
        </Paper>
      )}
    </div>
  );
}
