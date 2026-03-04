import { NextRequest } from "next/server";

import { DEFAULT_COMPETITOR_IDS, DEFAULT_PRIMARY_TECH } from "@/lib/constants";
import { ensureAppSetup } from "@/lib/api/bootstrap";
import { badRequest, internalError, ok } from "@/lib/api/response";
import { parseObjectId, updateRulesetSchema } from "@/lib/api/validation";
import { getRulesetsCollection } from "@/lib/db/collections";
import { ensureGlobalRuleset } from "@/lib/rules/defaults";
import { parseRuleExpression } from "@/lib/rules/parser";

interface Params {
  params: Promise<{ siteId: string }>;
}

export async function GET(_request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const siteObjectId = parseObjectId(siteId);

    const rulesets = await getRulesetsCollection();
    const siteRuleset = await rulesets.findOne({
      scope: "site",
      siteId: siteObjectId,
      isActive: true
    });

    if (siteRuleset) {
      return ok({ item: siteRuleset, source: "site" });
    }

    const globalRuleset = await ensureGlobalRuleset();
    return ok({ item: globalRuleset, source: "global" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load ruleset";
    return internalError(message);
  }
}

export async function PUT(request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const siteObjectId = parseObjectId(siteId);

    const payload = await request.json();
    const parsed = updateRulesetSchema.safeParse(payload);

    if (!parsed.success) {
      return badRequest(parsed.error.issues.map((issue) => issue.message).join(", "));
    }

    const input = parsed.data;

    for (const rule of input.expressionRules) {
      try {
        parseRuleExpression(rule.expression);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Invalid expression";
        return badRequest(`Rule '${rule.name}' invalid: ${message}`);
      }
    }

    const now = new Date();
    const rulesets = await getRulesetsCollection();
    const existing = await rulesets.findOne({ scope: "site", siteId: siteObjectId });

    const updates = {
      primaryTech: DEFAULT_PRIMARY_TECH,
      competitors: input.competitors ?? DEFAULT_COMPETITOR_IDS,
      expressionRules: input.expressionRules,
      isActive: true,
      updatedAt: now
    };

    if (existing && existing._id) {
      const updated = await rulesets.findOneAndUpdate(
        { _id: existing._id },
        {
          $set: updates
        },
        {
          returnDocument: "after"
        }
      );

      return ok({ item: updated });
    }

    const document = {
      scope: "site" as const,
      siteId: siteObjectId,
      ...updates,
      createdAt: now
    };

    const result = await rulesets.insertOne(document);

    return ok(
      {
        item: {
          ...document,
          _id: result.insertedId
        }
      },
      201
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update ruleset";
    return internalError(message);
  }
}
