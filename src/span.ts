/**
 * A range in the original source. Lines and columns start at 1; offsets start at 0. `file` names
 * a 마중 structure's file (DESIGN 13절); the file being compiled has none.
 */
export type Span = {
  line: number;
  column: number;
  start: number;
  end: number;
  file?: string;
};

/** The span from the start of `first` to the end of `last`. */
export function join(first: Span, last: Span): Span {
  const span: Span = { line: first.line, column: first.column, start: first.start, end: last.end };
  if (first.file !== undefined) span.file = first.file;
  return span;
}

/** "3:5", or "마중/Stack.kt 3:5" in a 마중 structure's file. */
export function where(span: Span): string {
  return `${span.file ? `${span.file} ` : ""}${span.line}:${span.column}`;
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

/** Whether a file is one of the 마중 structures' own sources (src/structures.ts names them `마중/...`). */
export function inStructure(file: string | undefined): boolean {
  return file !== undefined && file.startsWith("마중/");
}
