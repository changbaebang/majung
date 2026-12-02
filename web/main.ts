// Playground entry. Imports only src/compile.ts (AGENTS.md). What it shows: DESIGN.md section 11.
import {
  compile, LEVELS, readLevel, withLevel, type CompileResult, type RunResult, type Span, type Stage, type TokenKind,
} from "../src/compile.ts";

type Tab = "tokens" | "ast" | "ir" | "js";
type Range = { start: number; end: number };
type Example = { name: string; title: string; group: string; level: number; source: string };

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const editor = byId<HTMLTextAreaElement>("source");
const backdrop = byId("backdrop");
const stage = byId("stage");
const exampleList = byId<HTMLSelectElement>("example");
const levelList = byId<HTMLSelectElement>("level");
const tabs = [...document.querySelectorAll<HTMLButtonElement>("[data-tab]")];

/** Where each stage's error is shown. The level and type checks look at the AST. */
const TAB_OF_STAGE: Record<Stage, Tab> = { level: "ast", lex: "tokens", parse: "ast", check: "ast", lower: "ir", codegen: "js", run: "js" };

/** A run that takes longer than this is stopped (D-86). */
const TIME_LIMIT = 3000;

let compiled: CompileResult = compile("");
let tab: Tab = "tokens";
/** The source range of whatever the pointer is over on the right. */
let hovered: Range | null = null;
let worker: Worker | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Builds an element. Text always goes in as text, never as HTML. */
function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (className) made.className = className;
  made.append(...children);
  return made;
}

/** Links an element to the source it came from. */
function mark(target: HTMLElement, range: Range): void {
  target.dataset.start = String(range.start);
  target.dataset.end = String(range.end);
}

/** The source range of each line, counted from 1. */
function lineRange(line: number): Range | null {
  const lines = editor.value.split("\n");
  if (line < 1 || line > lines.length) return null;
  const start = lines.slice(0, line - 1).reduce((offset, text) => offset + text.length + 1, 0);
  return { start, end: start + lines[line - 1]!.length };
}

const lineAt = (offset: number) => editor.value.slice(0, offset).split("\n").length;

// Source pane

/** Draws the highlights behind the textarea. */
function paintSource(): void {
  const text = editor.value;
  const marks: (Range & { className: string })[] = [];
  if (hovered) marks.push({ ...hovered, className: "hover" });
  if (compiled.error) {
    const broken = lineRange(compiled.error.span.line);
    // An error at the end of the file may sit on an empty line, so take the line before.
    const shown = broken && broken.end > broken.start ? broken : lineRange(compiled.error.span.line - 1);
    if (shown) marks.push({ ...shown, className: "error" });
  }

  const edges = [...new Set([0, text.length, ...marks.flatMap((m) => [m.start, m.end])])].sort((a, b) => a - b);
  const pieces = edges.slice(0, -1).map((start, index) => {
    const end = edges[index + 1]!;
    const classes = marks.filter((m) => m.start <= start && end <= m.end).map((m) => m.className);
    return element("span", classes.join(" "), text.slice(start, end));
  });
  // The extra newline lets the copy scroll as far as the textarea does.
  backdrop.replaceChildren(...pieces, "\n ");
  syncScroll();
}

function syncScroll(): void {
  backdrop.scrollTop = editor.scrollTop;
  backdrop.scrollLeft = editor.scrollLeft;
}

// Stage pane

/** Keywords are the token kinds spelled as words (`fun`, `val`); the rest are symbols. */
function chipClass(kind: TokenKind): string {
  if (kind === "IDENT") return "name";
  if (kind === "INT" || kind === "DOUBLE" || kind === "CHAR" || kind === "STRING") return "literal";
  if (kind === "NEWLINE" || kind === "EOF") return "layout";
  return /^[a-z]+$/.test(kind) ? "keyword" : "symbol";
}

/** Tokens in source order, one row for each source line. */
function tokenView(tokens: NonNullable<CompileResult["tokens"]>): Node[] {
  const rows = new Map<number, HTMLElement>();
  for (const { kind, text, span } of tokens) {
    let row = rows.get(span.line);
    if (!row) {
      row = element("div", "token-line", element("span", "number", String(span.line)));
      rows.set(span.line, row);
    }
    const shown = kind === "NEWLINE" ? "⏎" : kind === "EOF" ? "∎" : text;
    const chip = element("span", `chip mono ${chipClass(kind)}`, shown, element("small", "", kind));
    mark(chip, span);
    row.append(chip);
  }
  return [...rows.values()];
}

/** Any AST or IR node as a tree that folds. A node is an object with a span. */
function treeView(node: Record<string, unknown>, field = ""): HTMLElement {
  const kind = String(node.kind ?? (field || "Program"));
  const attributes: string[] = [];
  const children: HTMLElement[] = [];

  for (const [key, value] of Object.entries(node)) {
    if (key === "kind" || key === "span") continue;
    if (Array.isArray(value) && value.length > 0 && typeof value[0] === "object" && value[0] !== null) {
      value.forEach((child, index) => children.push(treeView(child as Record<string, unknown>, `${key}[${index}]`)));
    } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      children.push(treeView(value as Record<string, unknown>, key));
    } else if (!(Array.isArray(value) && value.length === 0) && value !== null && value !== false) {
      attributes.push(`${key}=${JSON.stringify(value)}`);
    }
  }

  const heading = element(children.length > 0 ? "summary" : "div", `node mono ${kind}`);
  if (field) heading.append(element("span", "field", `${field}: `));
  heading.append(element("b", "", kind), element("span", "attribute", ` ${attributes.join(" ")}`));
  if (node.span) mark(heading, node.span as Span);
  if (children.length === 0) return heading;

  const folded = element("details", "", heading, ...children);
  folded.open = true;
  return folded;
}

/** The generated code, with the source line each JavaScript line translates in the margin. */
function jsView(js: string, lineMap: CompileResult["lineMap"]): Node[] {
  const source = new Map(lineMap.map((entry) => [entry.jsLine, entry.sourceLine]));
  return js.trimEnd().split("\n").map((text, index) => {
    const line = source.get(index + 1);
    const row = element("div", "js-line", element("span", "number", line ? String(line) : ""), element("code", "", text));
    const range = line ? lineRange(line) : null;
    if (line && range) {
      mark(row, range);
      row.dataset.line = String(line);
    }
    return row;
  });
}

function stageView(): Node[] {
  const { tokens, ast, ir, js, lineMap, error } = compiled;
  if (tab === "tokens" && tokens) return tokenView(tokens);
  if (tab === "ast" && ast && !(error && TAB_OF_STAGE[error.stage] === "ast")) return [treeView(ast)];
  if (tab === "ir" && ir) return [treeView(ir)];
  if (tab === "js" && js) return jsView(js, lineMap);
  const here = error && TAB_OF_STAGE[error.stage] === tab;
  // A check error still has the AST to show under it.
  const tree = here && tab === "ast" && ast ? [treeView(ast)] : [];
  return [element("p", "note", here ? error.message : "앞 단계의 오류를 고치면 보입니다."), ...tree];
}

function renderStage(): void {
  for (const button of tabs) {
    button.setAttribute("aria-selected", String(button.dataset.tab === tab));
    button.classList.toggle("failed", !!compiled.error && TAB_OF_STAGE[compiled.error.stage] === button.dataset.tab);
  }
  stage.replaceChildren(...stageView());
  stage.scrollTop = 0;
  paintStage();
  if (tab === "js") revealProgram();
}

/** In the JS tab, scrolls the pane (not the page) to where the program starts below the runtime. */
function revealProgram(): void {
  const target = stage.querySelector<HTMLElement>(".js-line[data-line]");
  if (!target) return;
  stage.scrollTop += target.getBoundingClientRect().top - stage.getBoundingClientRect().top - stage.clientHeight / 3;
}

/** Marks what covers the cursor or selection in the source. */
function paintStage(): void {
  const from = editor.selectionStart;
  const to = editor.selectionEnd;
  const watching = document.activeElement === editor;
  let innermost: { target: HTMLElement; size: number }[] = [];

  for (const target of stage.querySelectorAll<HTMLElement>("[data-start]")) {
    const start = Number(target.dataset.start);
    const end = Number(target.dataset.end);
    // A JavaScript line stands for a whole source line.
    const covers = target.dataset.line
      ? watching && lineAt(from) === Number(target.dataset.line)
      : watching && start <= from && from < end && to <= end;
    target.classList.toggle("hit", covers);
    target.classList.remove("hit-inner");
    if (!covers) continue;
    const size = end - start;
    if (innermost.length === 0 || size < innermost[0]!.size) innermost = [{ target, size }];
    else if (size === innermost[0]!.size) innermost.push({ target, size });
  }
  for (const { target } of innermost) target.classList.add("hit-inner");
}

// Run pane

function stopRun(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  worker?.terminate();
  worker = null;
}

function showRun(result: RunResult | null, status: string): void {
  byId("output").textContent = result ? result.output.join("\n") : "";
  byId("run-error").textContent = result?.error ?? "";
  byId("status").textContent = status;
  byId<HTMLButtonElement>("run").disabled = !compiled.js;
}

/** Runs the program in a worker, and stops it once it takes too long. */
function start(): void {
  if (!compiled.js) return;
  stopRun();
  const running = new Worker("./worker.js", { type: "module" });
  worker = running;
  showRun(null, "실행하는 중…");
  running.onmessage = (event: MessageEvent<RunResult>) => {
    stopRun();
    showRun(event.data, event.data.error ? "" : "끝까지 실행했어요.");
  };
  running.onerror = (event) => {
    stopRun();
    showRun({ output: [], error: `실행하지 못했어요. ${event.message}` }, "");
  };
  timer = setTimeout(() => {
    stopRun();
    showRun(
      { output: [], error: `${TIME_LIMIT / 1000}초가 지나도 끝나지 않아 멈췄어요. 끝나지 않는 반복이 있는지 확인해 보세요.` },
      "",
    );
  }, TIME_LIMIT);
  running.postMessage(compiled.js);
}

// Events

/** Compiles the source again. An earlier run no longer matches it, so it is dropped. */
function refresh(): void {
  stopRun();
  compiled = compile(editor.value);
  hovered = null;
  byId("error").textContent = compiled.error?.message ?? "";
  const level = readLevel(editor.value);
  levelList.value = level === null ? "" : String(level);
  paintSource();
  renderStage();
  showRun(null, compiled.js ? "" : "오류를 고치면 실행할 수 있어요.");
}

editor.addEventListener("input", refresh);
editor.addEventListener("scroll", syncScroll);
// selectionchange also covers clicks and arrow keys.
document.addEventListener("selectionchange", paintStage);
editor.addEventListener("blur", paintStage);

for (const button of tabs) {
  button.addEventListener("click", () => {
    tab = button.dataset.tab as Tab;
    hovered = null;
    renderStage();
    paintSource();
  });
}

stage.addEventListener("mouseover", (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>("[data-start]");
  hovered = target ? { start: Number(target.dataset.start), end: Number(target.dataset.end) } : null;
  paintSource();
});
stage.addEventListener("mouseleave", () => {
  hovered = null;
  paintSource();
});

byId("run").addEventListener("click", start);

// The level lives in the file's first comment; choosing one rewrites that comment (D-88).
levelList.replaceChildren(
  element("option", "", "?"),
  ...LEVELS.map(({ level, title }) => {
    const option = element("option", "", `${level}. ${title}`);
    option.value = String(level);
    return option;
  }),
);
levelList.options[0]!.value = "";
levelList.options[0]!.disabled = true;
levelList.addEventListener("change", () => {
  if (levelList.value === "") return;
  editor.value = withLevel(editor.value, Number(levelList.value));
  refresh();
});

async function loadExamples(): Promise<void> {
  const response = await fetch("./examples.json");
  if (!response.ok) throw new Error(`examples.json: ${response.status}`);
  const examples = (await response.json()) as Example[];
  const groups = new Map<string, HTMLOptGroupElement>();
  for (const { name, title, group, level } of examples) {
    let list = groups.get(group);
    if (!list) {
      list = element("optgroup");
      list.label = group;
      groups.set(group, list);
    }
    list.append(element("option", "", `${name} ${title} (레벨 ${level})`));
  }
  // The options keep the order of the list, so an option's index is its example's.
  exampleList.replaceChildren(...groups.values());
  const show = () => {
    editor.value = examples[exampleList.selectedIndex]?.source ?? "";
    editor.scrollTop = 0;
    refresh();
  };
  exampleList.addEventListener("change", show);
  show();
}

refresh();
loadExamples().catch((error) => {
  byId("error").textContent = `예제를 불러오지 못했습니다. ${error}`;
});
