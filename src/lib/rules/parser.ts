import type { RuleExpressionAST, RuleToken } from "@/types/rules";

class Parser {
  private index = 0;

  constructor(private readonly tokens: RuleToken[]) {}

  parse(): RuleExpressionAST {
    const expression = this.parseOr();
    if (this.index < this.tokens.length) {
      throw new Error("Unexpected token at end of expression");
    }
    return expression;
  }

  private parseOr(): RuleExpressionAST {
    let left = this.parseAnd();
    while (this.match("OR")) {
      const right = this.parseAnd();
      left = {
        type: "OR",
        left,
        right
      };
    }
    return left;
  }

  private parseAnd(): RuleExpressionAST {
    let left = this.parseNot();
    while (this.match("AND")) {
      const right = this.parseNot();
      left = {
        type: "AND",
        left,
        right
      };
    }
    return left;
  }

  private parseNot(): RuleExpressionAST {
    if (this.match("NOT")) {
      return {
        type: "NOT",
        child: this.parseNot()
      };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): RuleExpressionAST {
    const token = this.peek();
    if (!token) {
      throw new Error("Unexpected end of expression");
    }

    if (token.type === "LPAREN") {
      this.index += 1;
      const expression = this.parseOr();
      this.expect("RPAREN");
      return expression;
    }

    if (token.type === "TERM") {
      this.index += 1;
      return {
        type: "TERM",
        value: token.value
      };
    }

    throw new Error(`Unexpected token ${token.type}`);
  }

  private expect(type: RuleToken["type"]): void {
    const token = this.peek();
    if (!token || token.type !== type) {
      throw new Error(`Expected ${type}`);
    }
    this.index += 1;
  }

  private match(type: RuleToken["type"]): boolean {
    const token = this.peek();
    if (!token || token.type !== type) {
      return false;
    }
    this.index += 1;
    return true;
  }

  private peek(): RuleToken | undefined {
    return this.tokens[this.index];
  }
}

function readQuoted(input: string, start: number): [string, number] {
  let cursor = start + 1;
  let value = "";

  while (cursor < input.length) {
    const char = input[cursor];
    if (char === "\\" && cursor + 1 < input.length) {
      value += input[cursor + 1];
      cursor += 2;
      continue;
    }
    if (char === '"') {
      return [value, cursor + 1];
    }
    value += char;
    cursor += 1;
  }

  throw new Error("Unclosed quoted string");
}

function readWord(input: string, start: number): [string, number] {
  let cursor = start;
  let value = "";

  while (cursor < input.length) {
    const char = input[cursor];
    if (/\s/.test(char) || char === "(" || char === ")") {
      break;
    }
    value += char;
    cursor += 1;
  }

  return [value, cursor];
}

export function tokenizeRuleExpression(expression: string): RuleToken[] {
  const tokens: RuleToken[] = [];
  let cursor = 0;

  while (cursor < expression.length) {
    const char = expression[cursor];

    if (/\s/.test(char)) {
      cursor += 1;
      continue;
    }

    if (char === "(") {
      tokens.push({ type: "LPAREN" });
      cursor += 1;
      continue;
    }

    if (char === ")") {
      tokens.push({ type: "RPAREN" });
      cursor += 1;
      continue;
    }

    if (char === '"') {
      const [quoted, nextCursor] = readQuoted(expression, cursor);
      if (!quoted.trim()) {
        throw new Error("Quoted term cannot be empty");
      }
      tokens.push({ type: "TERM", value: quoted.trim() });
      cursor = nextCursor;
      continue;
    }

    const [word, nextCursor] = readWord(expression, cursor);
    const normalized = word.trim();
    if (!normalized) {
      cursor = nextCursor;
      continue;
    }

    const upper = normalized.toUpperCase();
    if (upper === "AND" || upper === "OR" || upper === "NOT") {
      tokens.push({ type: upper });
    } else {
      tokens.push({ type: "TERM", value: normalized });
    }
    cursor = nextCursor;
  }

  if (tokens.length === 0) {
    throw new Error("Expression cannot be empty");
  }

  return tokens;
}

export function parseRuleExpression(expression: string): RuleExpressionAST {
  const tokens = tokenizeRuleExpression(expression);
  const parser = new Parser(tokens);
  return parser.parse();
}
