import { readdirSync } from "node:fs";
import { join } from "node:path";
import { compile, run } from "./compile.ts";
import { formatTokens } from "./lexer.ts";
import { formatAst } from "./parser.ts";
import { formatIr } from "./lower.ts";

const USAGE = "usage: bun run majung <run|compile|dump|kotlin> <file> [--level N] [--drawer DIR]";

function parseArgs(args: string[]): { command: string; file: string; level?: number; drawer?: string } | null {
  const rest = [...args];
  let level: number | undefined;
  let drawer: string | undefined;
  const drawerFlag = rest.indexOf("--drawer");
  if (drawerFlag !== -1) {
    drawer = rest[drawerFlag + 1];
    if (!drawer) return null;
    rest.splice(drawerFlag, 2);
  }
  const flag = rest.indexOf("--level");
  if (flag !== -1) {
    level = Number(rest[flag + 1]);
    if (!Number.isInteger(level)) return null;
    rest.splice(flag, 2);
  }
  const [command, file] = rest;
  if (!command || !file || rest.length !== 2 || !["compile", "run", "dump", "kotlin"].includes(command)) return null;
  return { command, file, level, drawer };
}

function fail(message: string): void {
  console.error(message);
  // Setting the code instead of exiting lets piped output finish.
  process.exitCode = 1;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const { command, file, level } = args;
  if (!(await Bun.file(file).exists())) return fail(`no such file: ${file}`);
  // With --drawer, every .kt file in that folder is compiled with the file (DESIGN 13절).
  const drawer = args.drawer
    ? await Promise.all(
        readdirSync(args.drawer)
          .filter((name) => name.endsWith(".kt"))
          .sort()
          .map(async (name) => ({ name, source: await Bun.file(join(args.drawer!, name)).text() })),
      )
    : [];
  const { tokens, ast, ir, js, kotlin, error } = compile(await Bun.file(file).text(), { level, drawer });

  if (command === "dump") {
    // Whatever compiled is worth seeing, even when a later stage failed.
    if (tokens) process.stdout.write(`== tokens\n${formatTokens(tokens)}`);
    if (ast) process.stdout.write(`== ast\n${formatAst(ast)}`);
    if (ir) process.stdout.write(`== ir\n${formatIr(ir)}`);
  }
  if (error) return fail(error.message);
  if (command === "compile") process.stdout.write(js!);
  if (command === "kotlin") process.stdout.write(kotlin!);
  if (command === "run") {
    const result = run(js!);
    for (const line of result.output) console.log(line);
    if (result.error) fail(result.error);
  }
}

await main();
