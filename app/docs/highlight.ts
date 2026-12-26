/**
 * Splits a line of example code into colored pieces. It only has to know the
 * few shapes the guide writes: JSON, curl, fetch and Python requests.
 */

export type TokenKind =
  | "field"
  | "string"
  | "word"
  | "call"
  | "number"
  | "mark"
  | "placeholder"
  | "plain";

export interface Token {
  text: string;
  kind: TokenKind;
}

const RULES: [TokenKind, string][] = [
  // A name before a colon, quoted or not, or one given to a Python call
  ["field", String.raw`"[^"]*"(?=\s*:)|\b[A-Za-z]\w*(?=:|=[{"])`],
  ["string", String.raw`"[^"]*"`],
  // curl's -H and -d, then the words of each language
  [
    "word",
    String.raw`(?<=\s)-[A-Za-z]\b|\b(?:curl|import|const|await|true|false|True|False)\b`,
  ],
  ["call", String.raw`\b\w+(?=\()`],
  ["number", String.raw`\b\d+(?:\.\d+)?\b`],
  ["mark", String.raw`[{}[\]():;,.='\\]+`],
];

const PATTERN = new RegExp(
  RULES.map(([, source]) => `(${source})`).join("|"),
  "g",
);

/** What the reader has to replace with their own. */
const PLACEHOLDER = /(YOUR_KEY|[A-Z]+_ID)/;

export function highlight(line: string): Token[] {
  const tokens: Token[] = [];
  const add = (text: string, kind: TokenKind) => {
    text.split(PLACEHOLDER).forEach((piece, i) => {
      // split() puts what it matched at every second place
      if (piece) tokens.push({ text: piece, kind: i % 2 ? "placeholder" : kind });
    });
  };

  let from = 0;
  for (const match of line.matchAll(PATTERN)) {
    add(line.slice(from, match.index), "plain");
    const rule = match.slice(1).findIndex((group) => group !== undefined);
    add(match[0], RULES[rule][0]);
    from = match.index + match[0].length;
  }
  add(line.slice(from), "plain");
  return tokens;
}
