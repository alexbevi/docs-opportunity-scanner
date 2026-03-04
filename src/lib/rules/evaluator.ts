import type { RuleExpressionAST } from "@/types/rules";

export interface RuleEvaluationContext {
  hasTerm: (term: string) => boolean;
}

export function evaluateRuleExpression(
  ast: RuleExpressionAST,
  context: RuleEvaluationContext
): boolean {
  switch (ast.type) {
    case "TERM":
      return context.hasTerm(ast.value);
    case "NOT":
      return !evaluateRuleExpression(ast.child, context);
    case "AND":
      return evaluateRuleExpression(ast.left, context) && evaluateRuleExpression(ast.right, context);
    case "OR":
      return evaluateRuleExpression(ast.left, context) || evaluateRuleExpression(ast.right, context);
    default: {
      const neverValue: never = ast;
      throw new Error(`Unsupported node type: ${JSON.stringify(neverValue)}`);
    }
  }
}
