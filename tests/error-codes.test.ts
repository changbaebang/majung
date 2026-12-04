import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// D-102: messages stay in the code that raises them, and every error code is reached by a test.
const root = join(import.meta.dir, "..");
const codes = (dir: string) =>
  new Set(
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(ts|kts?)$/.test(file))
      .flatMap((file) => readFileSync(join(dir, file), "utf8").match(/M-[A-Z]+-\d{3}/g) ?? []),
  );

/** Codes no program can reach while every level is built (they return if a level is added unbuilt). */
const UNREACHABLE = new Set(["M-LEVEL-002", "M-PARSE-002"]);

test("every error code in src is reached by a test", () => {
  const tested = codes(join(root, "tests"));
  const missing = [...codes(join(root, "src"))].filter((code) => !tested.has(code) && !UNREACHABLE.has(code)).sort();
  expect(missing).toEqual([]);
});
