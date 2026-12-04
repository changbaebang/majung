// Builds the playground into web/dist. scripts/dev.ts serves the same pieces. No dependencies.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readLevel } from "../src/levels.ts";

const root = join(import.meta.dir, "..");
export const web = join(root, "web");

/** `drawer`: compiled with the drawer, as the problems are (D-95). */
export type Example = { name: string; title: string; group: string; level: number; source: string; drawer: boolean };

/** A drawer file: one of the learner's own data structures (DESIGN 13절). */
export type DrawerFile = { name: string; source: string };

/** The drawer every problem is compiled with, in name order (D-94, D-95). */
export function drawer(): DrawerFile[] {
  const dir = join(root, "examples", "drawer");
  return readdirSync(dir)
    .filter((file) => file.endsWith(".kt"))
    .sort()
    .map((name) => ({ name, source: readFileSync(join(dir, name), "utf8") }));
}

/**
 * The examples the playground lists, in this order (D-88). examples/semantics only pins Kotlin's
 * behaviour for the tests, so it is left out.
 */
const GROUPS: [folder: string, group: string][] = [
  ["basics", "기본 문법"],
  ["structures", "마중 자료구조"],
  ["data-structures", "자료구조"],
  ["problems", "문제 풀이"],
];

/** The first line's title: "// 레벨 6: 상속" → "상속", "// 문제: 괄호 짝 맞추기" → "괄호 짝 맞추기". */
function titleOf(source: string, name: string): string {
  const first = source.split("\n").find((line) => line.trim() !== "") ?? "";
  const match = /^\/\/\s*(?:레벨\s*\d+|문제)\s*:\s*(.+)$/.exec(first.trim());
  return match ? match[1]! : name;
}

export async function examples(): Promise<Example[]> {
  const found: Example[] = [];
  for (const [folder, group] of GROUPS) {
    const dir = join(root, "examples", folder);
    const files = readdirSync(dir).filter((file) => /\.kts?$/.test(file)).sort();
    for (const file of files) {
      const source = await Bun.file(join(dir, file)).text();
      const name = file.split("_")[0]!;
      found.push({ name, title: titleOf(source, name), group, level: readLevel(source) ?? 0, source, drawer: folder === "problems" });
    }
  }
  return found;
}

/** A browser script built from one entry in web/ and what it imports. */
export async function bundle(entry: "main.ts" | "worker.ts"): Promise<string> {
  const result = await Bun.build({ entrypoints: [join(web, entry)], target: "browser" });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  return result.outputs[0]!.text();
}

export async function build(outdir: string): Promise<void> {
  mkdirSync(outdir, { recursive: true });
  await Bun.write(join(outdir, "index.html"), Bun.file(join(web, "index.html")));
  await Bun.write(join(outdir, "main.js"), await bundle("main.ts"));
  await Bun.write(join(outdir, "worker.js"), await bundle("worker.ts"));
  await Bun.write(join(outdir, "examples.json"), JSON.stringify({ examples: await examples(), drawer: drawer() }));
}

if (import.meta.main) {
  const outdir = join(web, "dist");
  await build(outdir);
  console.log(`built ${outdir}`);
}
