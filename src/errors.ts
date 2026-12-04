import { where, type Span } from "./span.ts";

export type Stage = "level" | "lex" | "parse" | "check" | "lower" | "codegen" | "run";

/**
 * Every error the learner sees: where it happened, a code that tests and docs can refer to,
 * and a message in Korean (D-27). `kotlin` is what kotlinc says about the same code, for
 * "진짜 Kotlin에서는:"; only where tests/error-catalog pins it against kotlinc (D-101).
 */
export class MajungError extends Error {
  constructor(
    readonly stage: Stage,
    readonly span: Span,
    readonly code: string,
    readonly detail: string,
    readonly kotlin?: string,
  ) {
    super(`${where(span)} ${stage} ${code}: ${detail}`);
    this.name = "MajungError";
  }
}
