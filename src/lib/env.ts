import { loadEnvConfig } from "@next/env";
import { z } from "zod";

if (typeof window === "undefined") {
  loadEnvConfig(process.cwd());
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().default("mongodb://localhost:27017"),
  MONGODB_DB_NAME: z.string().default("docs_opportunity_scanner"),
  WORKER_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(10000),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(1),
  RATE_LIMIT_PER_SECOND: z.coerce.number().positive().default(2),
  CLOUDFLARE_MARKDOWN_URL: z.string().optional(),
  CLOUDFLARE_API_TOKEN: z.string().optional(),
  SCHEDULER_ENABLED: z.enum(["true", "false"]).default("true"),
  PLAYWRIGHT_ENABLED: z.enum(["true", "false"]).default("false")
});

export type AppEnv = z.infer<typeof envSchema>;

export const env: AppEnv = envSchema.parse(process.env);
