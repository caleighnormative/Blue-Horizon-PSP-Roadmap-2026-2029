import { useState } from 'react';
import {
  Paper,
  Box,
  Stack,
  Dialog,
  DialogContent,
  IconButton,
  Button,
  Typography,
  Alert,
  RadioGroup,
  FormControlLabel,
  Radio,
  FormLabel,
} from '@mui/material';
import { Close } from '@mui/icons-material';
import { experimental_useObject as useObject } from '@ai-sdk/react';
import { z } from 'zod';

import type { RouterOutput } from '~/utils/trpc';

import { quizSchema } from '~/utils/demo/quiz';
import { useZodForm } from '~/components/Form';

interface DocumentChatProps {
  document: RouterOutput['document']['list']['items'][0];
}

const DocumentChat = ({ document }: DocumentChatProps) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [quizResults, setQuizResults] = useState<boolean[] | null>(null);
  const { isLoading, object, submit, error } = useObject({
    api: '/api/demo/quiz/documents',
    schema: quizSchema,
  });

  const quizFormSchema = z.object({
    answers: z.array(z.number().min(0).max(2)),
  });

  const form = useZodForm({
    schema: quizFormSchema,
    defaultValues: {
      answers: [],
    },
  });

  const handleOpenDialog = () => setIsDialogOpen(true);
  const handleCloseDialog = () => setIsDialogOpen(false);

  const handleQuizSubmit = (values: { answers: number[] }) => {
    if (!object?.questions) return;
    const correctAnswers = object.questions.map((q) => q?.correctAnswer);
    const results = values.answers.map(
      (answer, index) => answer === correctAnswers[index],
    );
    setQuizResults(results);
  };

  if (document.uploadStatus !== 'PROCESSED') {
    return null;
  }

  return (
    <>
      <Button
        fullWidth
        size="small"
        variant="outlined"
        onClick={handleOpenDialog}
      >
        Generate a Quiz for this document
      </Button>

      <Dialog
        open={isDialogOpen}
        onClose={handleCloseDialog}
        aria-labelledby="chat-dialog-title"
        fullWidth
        maxWidth="sm"
      >
        <IconButton
          aria-label="close"
          onClick={handleCloseDialog}
          sx={(theme) => ({
            position: 'absolute',
            right: 8,
            top: 8,
            color: theme.palette.grey[500],
          })}
        >
          <Close />
        </IconButton>
        <DialogContent>
          <Paper elevation={0} sx={{ backgroundColor: 'transparent' }}>
            <Typography variant="h6" gutterBottom>
              Generate a Quiz for &quot;{document.title}&quot;
            </Typography>

            <Typography variant="subtitle1" sx={{ mb: 3 }}>
              Using parsed content of the document, a 3 question quiz will be
              generated using experimental structured data capabilities from AI
              SDK, utilizing claude-haiku.
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                An error occurred while chatting. Please try again.
              </Alert>
            )}

            {object && (
              <form onSubmit={form.handleSubmit(handleQuizSubmit)}>
                {object.questions?.map((question, index) => (
                  <Box key={question?.question} sx={{ mb: 2 }}>
                    <FormLabel component="legend">
                      {question?.question}
                      {quizResults && (
                        <Typography
                          color={quizResults[index] ? 'success' : 'error'}
                          sx={{ fontWeight: '700', mt: 1 }}
                        >
                          {quizResults[index] ? 'Correct' : 'Incorrect'}
                        </Typography>
                      )}
                    </FormLabel>
                    <RadioGroup
                      name={`answers.${index}`}
                      value={form.watch(`answers.${index}`)}
                      onChange={(event) =>
                        form.setValue(
                          `answers.${index}`,
                          parseInt(event.target.value),
                        )
                      }
                    >
                      {question?.choices?.map((choice, choiceIndex) => (
                        <FormControlLabel
                          key={choice}
                          value={choiceIndex}
                          control={<Radio />}
                          label={choice}
                        />
                      ))}
                    </RadioGroup>
                  </Box>
                ))}
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  disabled={isLoading}
                >
                  Submit Quiz
                </Button>
              </form>
            )}

            <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
              {object && (
                <>
                  <Typography variant="h5">Object data</Typography>

                  <pre>{JSON.stringify(object, null, 2)}</pre>
                </>
              )}
              <Typography variant="h5" sx={{ m: 0 }}>
                Schema
              </Typography>
              <code style={{ whiteSpace: 'pre-wrap' }}>
                {`z.object({
  questions: z.array(
    z.object({
      question: z.string(),
      choices: z.array(z.string()).length(3),
      correctAnswer: z.number().min(0).max(2)
        .describe('Index of correct answer, 0-2'),
    }),
  ),
});`}
              </code>
            </Paper>

            {!object && (
              <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
                <Button
                  type="button"
                  onClick={() => submit({ id: document.id })}
                  variant="contained"
                  color="primary"
                  loading={isLoading}
                >
                  Generate Quiz
                </Button>
              </Stack>
            )}
          </Paper>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DocumentChat;
