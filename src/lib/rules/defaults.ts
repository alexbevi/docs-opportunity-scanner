import { ObjectId } from "mongodb";

import {
  DEFAULT_COMPETITOR_IDS,
  DEFAULT_PRIMARY_TECH,
  DEFAULT_TECHS,
  PRIMARY_TECH_ID
} from "@/lib/constants";
import { getRulesetsCollection } from "@/lib/db/collections";
import type { Ruleset } from "@/types/domain";

function buildCompetitorExpression(): string {
  return DEFAULT_COMPETITOR_IDS.join(" OR ");
}

export function createDefaultRuleset(siteId?: ObjectId): Ruleset {
  const now = new Date();
  const scope = siteId ? "site" : "global";
  const competitorExpr = buildCompetitorExpression();

  return {
    scope,
    siteId,
    primaryTech: DEFAULT_PRIMARY_TECH,
    competitors: DEFAULT_COMPETITOR_IDS,
    expressionRules: [
      {
        id: "mongo-exclusive",
        name: "MongoDB Exclusive Mentions",
        description: "MongoDB mention without competitor mention",
        expression: `${PRIMARY_TECH_ID} AND NOT (${competitorExpr})`
      },
      {
        id: "mongo-comparative",
        name: "MongoDB with Competitors",
        description: "MongoDB mentioned together with at least one competitor",
        expression: `${PRIMARY_TECH_ID} AND (${competitorExpr})`
      },
      {
        id: "competitor-without-mongo",
        name: "Competitor Mentions Without MongoDB",
        description: "Competitor mention where MongoDB is not mentioned",
        expression: `(${competitorExpr}) AND NOT ${PRIMARY_TECH_ID}`
      }
    ],
    isActive: true,
    createdAt: now,
    updatedAt: now
  };
}

export async function ensureGlobalRuleset(): Promise<Ruleset> {
  const rulesets = await getRulesetsCollection();
  const existing = await rulesets.findOne({ scope: "global", isActive: true });

  if (existing) {
    return existing;
  }

  const defaultRuleset = createDefaultRuleset();
  const insertResult = await rulesets.insertOne(defaultRuleset);

  return {
    ...defaultRuleset,
    _id: insertResult.insertedId
  };
}

export function resolveTechDisplayName(techId: string): string {
  return DEFAULT_TECHS.find((tech) => tech.id === techId)?.displayName ?? techId;
}
