import { ObjectId } from "mongodb";
import { z } from "zod";

export const createSiteSchema = z.object({
  name: z.string().trim().min(1),
  baseUrl: z.string().url(),
  robotsPolicy: z.enum(["respect", "ignore"]).default("respect"),
  scheduleCron: z.string().trim().optional().nullable(),
  maxPages: z.number().int().positive().max(10000).optional(),
  maxRunMinutes: z.number().int().positive().max(720).optional(),
  languageScope: z.literal("en").default("en")
});

export const updateSiteSchema = createSiteSchema.partial().extend({
  status: z.enum(["active", "paused"]).optional()
});

export const expressionRuleSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  expression: z.string().trim().min(1),
  description: z.string().trim().optional()
});

export const updateRulesetSchema = z.object({
  competitors: z.array(z.string().trim().min(1)).optional(),
  expressionRules: z.array(expressionRuleSchema).min(1)
});

export function parseObjectId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw new Error(`Invalid ObjectId: ${id}`);
  }
  return new ObjectId(id);
}
