export type RuleExpressionAST =
  | {
      type: "TERM";
      value: string;
    }
  | {
      type: "NOT";
      child: RuleExpressionAST;
    }
  | {
      type: "AND" | "OR";
      left: RuleExpressionAST;
      right: RuleExpressionAST;
    };

export type RuleToken =
  | { type: "LPAREN" }
  | { type: "RPAREN" }
  | { type: "AND" }
  | { type: "OR" }
  | { type: "NOT" }
  | { type: "TERM"; value: string };
