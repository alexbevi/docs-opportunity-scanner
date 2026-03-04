import { describe, expect, test } from "vitest";

import { evaluateRuleExpression } from "@/lib/rules/evaluator";
import { parseRuleExpression, tokenizeRuleExpression } from "@/lib/rules/parser";

describe("rule parser", () => {
  test("tokenizes quoted phrases and operators", () => {
    const tokens = tokenizeRuleExpression('mongodb AND ("postgres sql" OR mysql)');
    expect(tokens.map((token) => token.type)).toEqual([
      "TERM",
      "AND",
      "LPAREN",
      "TERM",
      "OR",
      "TERM",
      "RPAREN"
    ]);
  });

  test("respects NOT > AND > OR precedence", () => {
    const ast = parseRuleExpression("mongodb OR mysql AND NOT postgres");

    const evaluate = (values: Record<string, boolean>) =>
      evaluateRuleExpression(ast, {
        hasTerm: (term) => values[term] ?? false
      });

    expect(evaluate({ mongodb: false, mysql: true, postgres: false })).toBe(true);
    expect(evaluate({ mongodb: false, mysql: true, postgres: true })).toBe(false);
    expect(evaluate({ mongodb: true, mysql: false, postgres: true })).toBe(true);
  });

  test("parses nested parenthesis", () => {
    const ast = parseRuleExpression("(mongodb AND postgres) OR (mysql AND NOT sqlite)");
    const result = evaluateRuleExpression(ast, {
      hasTerm: (term) => ["mysql"].includes(term)
    });

    expect(result).toBe(true);
  });
});
