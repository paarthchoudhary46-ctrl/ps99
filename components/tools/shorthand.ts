/**
 * Safe arithmetic for gem shorthand such as "1.5b + 300m - 20m".
 * Supports k, m, b, t suffixes, + - * / (and x / the multiply and divide signs), unary minus and parentheses.
 * Hand-written recursive descent parser: nothing is ever passed to eval or Function.
 */

export type EvalResult = { ok: true; value: number } | { ok: false; error: string };

class ParseError extends Error {}

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' }
  | { kind: 'lp' }
  | { kind: 'rp' };

const SUFFIXES: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 };
const NUMBER_RE = /^(?:\d[\d,]*(?:\.\d+)?|\.\d+)/;
const MAX_LENGTH = 200;
const MAX_DEPTH = 40;

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input.charAt(i);
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lp' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rp' });
      i += 1;
      continue;
    }
    if (ch === '+' || ch === '-') {
      tokens.push({ kind: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '*' || ch === '\u00D7') {
      tokens.push({ kind: 'op', value: '*' });
      i += 1;
      continue;
    }
    if (ch === '/' || ch === '\u00F7') {
      tokens.push({ kind: 'op', value: '/' });
      i += 1;
      continue;
    }
    const match = NUMBER_RE.exec(input.slice(i));
    if (!match) throw new ParseError(`Unexpected "${ch}". Use numbers, + - * / and parentheses.`);
    let value = Number(match[0].replace(/,/g, ''));
    i += match[0].length;
    const next = input.charAt(i);
    if (next !== '' && /[a-z]/i.test(next)) {
      const multiplier = SUFFIXES[next.toLowerCase()];
      if (multiplier === undefined) throw new ParseError(`Unknown suffix "${next}". Use k, m, b or t.`);
      value *= multiplier;
      i += 1;
      if (/[a-z]/i.test(input.charAt(i))) throw new ParseError('Only one suffix letter is allowed per number.');
    }
    tokens.push({ kind: 'num', value });
  }
  return tokens;
}

function describe(token: Token): string {
  if (token.kind === 'num') return 'a number';
  if (token.kind === 'op') return `"${token.value}"`;
  return token.kind === 'lp' ? '"("' : '")"';
}

class Parser {
  private pos = 0;
  private depth = 0;
  private readonly tokens: Token[];

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  parse(): number {
    const value = this.parseExpr();
    const rest = this.tokens[this.pos];
    if (rest) throw new ParseError(`Unexpected ${describe(rest)}. Check for a missing operator or parenthesis.`);
    return value;
  }

  private peekOp(...ops: string[]): '+' | '-' | '*' | '/' | null {
    const token = this.tokens[this.pos];
    return token && token.kind === 'op' && ops.includes(token.value) ? token.value : null;
  }

  private parseExpr(): number {
    let value = this.parseTerm();
    let op = this.peekOp('+', '-');
    while (op) {
      this.pos += 1;
      const right = this.parseTerm();
      value = op === '+' ? value + right : value - right;
      op = this.peekOp('+', '-');
    }
    return value;
  }

  private parseTerm(): number {
    let value = this.parseUnary();
    let op = this.peekOp('*', '/');
    while (op) {
      this.pos += 1;
      const right = this.parseUnary();
      if (op === '/') {
        if (right === 0) throw new ParseError('Cannot divide by zero.');
        value /= right;
      } else {
        value *= right;
      }
      op = this.peekOp('*', '/');
    }
    return value;
  }

  private parseUnary(): number {
    const op = this.peekOp('+', '-');
    if (op) {
      this.pos += 1;
      const value = this.parseUnary();
      return op === '-' ? -value : value;
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    const token = this.tokens[this.pos];
    if (!token) throw new ParseError('The expression ends too early. Add a number.');
    this.pos += 1;
    if (token.kind === 'num') return token.value;
    if (token.kind === 'lp') {
      this.depth += 1;
      if (this.depth > MAX_DEPTH) throw new ParseError('Too many nested parentheses.');
      const value = this.parseExpr();
      const close = this.tokens[this.pos];
      if (!close || close.kind !== 'rp') throw new ParseError('Missing closing parenthesis.');
      this.pos += 1;
      this.depth -= 1;
      return value;
    }
    throw new ParseError(`Unexpected ${describe(token)}. A number or "(" is expected here.`);
  }
}

export function evaluateShorthand(input: string): EvalResult {
  if (input.trim() === '') return { ok: false, error: 'Type a value or expression to calculate.' };
  if (input.length > MAX_LENGTH) return { ok: false, error: 'That expression is too long.' };
  try {
    const value = new Parser(tokenize(input)).parse();
    if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) {
      return { ok: false, error: 'The result is too large to show.' };
    }
    return { ok: true, value };
  } catch (error) {
    if (error instanceof ParseError) return { ok: false, error: error.message };
    return { ok: false, error: 'Could not read that expression.' };
  }
}
