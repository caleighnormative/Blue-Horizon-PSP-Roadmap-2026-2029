import { useState } from 'react';
import {
  Alert,
  Paper,
  Stack,
  TextField,
  Typography,
  Box,
  Button,
} from '@mui/material';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import Image from 'next/image';
import Markdown from 'react-markdown';

import styles from './Chat.module.scss';

interface ChatProps {
  title: string;
  subtitle: string;
  apiEndpoint: string;
  iconSrc: string;
  iconAlt: string;
  body?: Record<string, unknown>;
}

const Chat = ({
  title,
  subtitle,
  apiEndpoint,
  iconSrc,
  iconAlt,
  body,
}: ChatProps) => {
  const [input, setInput] = useState('');
  const { status, messages, sendMessage, error } = useChat({
    transport: new DefaultChatTransport({ api: apiEndpoint, body }),
  });

  const isLoading = status === 'submitted' || status === 'streaming';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input;
    setInput('');
    await sendMessage({ text });
  };

  return (
    <Paper elevation={0} sx={{ backgroundColor: 'transparent' }}>
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>

      <Typography variant="subtitle1" sx={{ mb: 3 }}>
        {subtitle}
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          An error occurred while chatting. Please try again.
        </Alert>
      )}

      <Box className={styles.chatContainer}>
        <div>
          {messages.map((m) => (
            <div
              key={m.id}
              className={`${styles.message} ${
                m.role === 'user' ? styles.userMessage : styles.aiMessage
              }`}
            >
              {m.role === 'assistant' && (
                <Image
                  src={iconSrc}
                  alt={iconAlt}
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
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          <Stack direction="row" spacing={2}>
            <TextField
              value={input}
              placeholder="Ask something..."
              onChange={(e) => setInput(e.target.value)}
              fullWidth
              disabled={isLoading}
              error={!!error}
              sx={{
                backgroundColor: 'white',
              }}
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
  );
};

export default Chat;
