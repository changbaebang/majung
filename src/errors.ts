import type { Span } from "./span.ts";

export type Stage = "level" | "lex" | "parse" | "check" | "lower" | "codegen" | "run";

/**
 * Every error the learner sees: where it happened, a code that tests and docs can refer to,
 * and a message in Korean (D-27).
 */
export class MajungError extends Error {
  constructor(
    readonly stage: Stage,
    readonly span: Span,
    readonly code: string,
    readonly detail: string,
  ) {
    super(`${span.line}:${span.column} ${stage} ${code}: ${detail}`);
    this.name = "MajungError";
  }
}
