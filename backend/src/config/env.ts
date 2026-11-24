import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('5000'),
  MONGODB_URI: z.string().optional(),
  SESSION_SECRET: z.string().optional(),
  FRONTEND_ORIGIN: z.string().default('http://localhost:3000'),
});

export const env = envSchema.parse(process.env);
