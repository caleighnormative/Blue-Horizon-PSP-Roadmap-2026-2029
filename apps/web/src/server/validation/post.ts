import { z } from 'zod';

export const addPostSchemaValidation = z.object({
  id: z.string().uuid().optional(),
  url: z.string().url(),
});
