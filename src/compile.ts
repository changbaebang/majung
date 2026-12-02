import { lex, type Token } from "./lexer.ts";
import { parse } from "./parser.ts";
import type { Program } from "./ast.ts";
import { check } from "./check.ts";
import { lower } from "./lower.ts";
import type { IrProgram } from "./ir.ts";
import { generate, type LineMapEntry } from "./codegen.ts";
import { MajungError } from "./errors.ts";
import { HIGHEST_LEVEL, IMPLEMENTED_LEVEL, LOWEST_LEVEL, readLevel } from "./levels.ts";

// The playground offers the levels and moves a file between them.
export { LEVELS, readLevel, withLevel } from "./levels.ts";

// web/ imports only this file, so what it needs to name is passed on from here.
export type { Token, TokenKind } from "./lexer.ts";
export type { Span } from "./span.ts";
export type { MajungError, Stage } from "./errors.ts";
export type { LineMapEntry } from "./codegen.ts";

/** Everything the playground shows. Each stage is filled in as far as compiling got. */
export type CompileResult = {
  level: number | null;
  tokens: Token[] | null;
  ast: Program | null;
  ir: IrProgram | null;
  js: string | null;
  lineMap: LineMapEntry[];
  error: MajungError | null;
};

export type CompileOptions = {
  /** Overrides the level written at the top of the file (D-17). */
  level?: number;
};

const START = { line: 1, column: 1, start: 0, end: 0 };

/** Which level to compile at: the option, else the file's comment (D-17). */
function levelOf(source: string, option: number | undefined): number {
  const level = option ?? readLevel(source);
  if (level === null) {
    throw new MajungError("level", START, "M-LEVEL-001", "파일 맨 위 주석에 레벨을 적어 주세요. 예: // 레벨 1");
  }
  if (!Number.isInteger(level) || level < LOWEST_LEVEL || level > HIGHEST_LEVEL) {
    throw new MajungError("level", START, "M-LEVEL-001", `레벨은 ${LOWEST_LEVEL}부터 ${HIGHEST_LEVEL}까지예요. 지금은 ${level}이에요.`);
  }
  if (level > IMPLEMENTED_LEVEL) {
    throw new MajungError(
      "level",
      START,
      "M-LEVEL-002",
      `레벨 ${level}${topic(level)} 아직 만들고 있어요. 지금 마중은 레벨 ${IMPLEMENTED_LEVEL}까지 실행할 수 있어요.`,
    );
  }
  return level;
}

export function compile(source: string, options: CompileOptions = {}): CompileResult {
  const result: CompileResult = { level: null, tokens: null, ast: null, ir: null, js: null, lineMap: [], error: null };
  try {
    result.level = levelOf(source, options.level);
    result.tokens = lex(source);
    result.ast = parse(result.tokens, source);
    const checked = check(result.ast, result.level);
    result.ir = lower(result.ast, checked);
    const output = generate(result.ir);
    result.js = output.js;
    result.lineMap = output.lineMap;
  } catch (error) {
    // Anything else is a bug in the compiler and should surface as one.
    if (!(error instanceof MajungError)) throw error;
    result.error = error;
  }
  return result;
}

export type RunResult = { output: string[]; error: string | null };

/** Runs compiled JavaScript and collects what it prints. */
export function run(js: string): RunResult {
  const output: string[] = [];
  try {
    // Standing in for console collects what println writes.
    new Function("console", js)({ log: (line: string) => output.push(line) });
  } catch (error) {
    return { output, error: error instanceof Error ? error.message : String(error) };
  }
  return { output, error: null };
}

/** 은 or 는 after a number as Korean reads it: 일, 삼, 육, 칠, 팔, 십 end in a consonant. */
function topic(n: number): string {
  const last = n % 10 === 0 ? 0 : n % 10;
  return [0, 1, 3, 6, 7, 8].includes(last) ? "은" : "는";
}
