import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { config } from 'dotenv';

// Load root .env (two levels up from apps/web/src/ → repo root)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, '../../.env') });
