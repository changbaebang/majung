/** A range in the original source. Lines and columns start at 1; offsets start at 0. */
export type Span = {
  line: number;
  column: number;
  start: number;
  end: number;
};

/** The span from the start of `first` to the end of `last`. */
export function join(first: Span, last: Span): Span {
  return { line: first.line, column: first.column, start: first.start, end: last.end };
}

/** Pretty JSON for the golden trees, with every span on one line as in tokens.txt. */
export function formatTree(tree: unknown): string {
  const compact = (key: string, value: unknown) => {
    if (key !== "span" || value === null || typeof value !== "object") return value;
    const { line, column, start, end } = value as Span;
    return `${line}:${column} ${start}-${end}`;
  };
  return `${JSON.stringify(tree, compact, 2)}\n`;
}
