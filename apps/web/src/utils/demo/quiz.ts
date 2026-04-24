import { z } from 'zod';

export const quizSchema = z.object({
  questions: z.array(
    z.object({
      question: z.string(),
      choices: z.array(z.string()),
      correctAnswer: z.number(), // Index of the correct answer (0-2)
    }),
  ),
});

export type Quiz = z.infer<typeof quizSchema>;
