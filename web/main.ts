// Playground entry. Imports only src/compile.ts (AGENTS.md). What it shows: DESIGN.md section 11.
import {
  compile, LEVELS, readLevel, STEP_LIMIT, STRUCTURES, withLevel,
  type Card, type CompileResult, type RunResult, type Span, type Stage, type Step, type TokenKind, type Value,
} from "../src/compile.ts";

type Tab = "tokens" | "ast" | "ir" | "js" | "kotlin";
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

/** The name of the example on screen, for the Kotlin file's name. */
let exampleName = "majung";

/** A run that takes longer than this is stopped (D-86). */
const TIME_LIMIT = 3000;

let compiled: CompileResult = compile("");
let tab: Tab = "tokens";
/** The source range of whatever the pointer is over on the right. */
let hovered: Range | null = null;
let worker: Worker | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** The last run, and the step being shown. */
let trace: RunResult | null = null;
let position = 0;
/** The timer of automatic replay, while it runs. */
let playing: ReturnType<typeof setInterval> | null = null;
const REPLAY_INTERVAL = 700;
/** How each list is shown, by the name that leads to it: cells, a stack or a queue (D-85). */
const views = new Map<string, View>();
type View = "칸" | "스택" | "큐";

const currentStep = (): Step | null => trace?.steps[position] ?? null;

/** The program in the editor; the editor may be showing a 마중 structure's source instead. */
let sourceText = "";
/** The 마중 structure's file in the editor (`마중/Stack.kt`), or null for the program. */
let viewing: string | null = null;
const fileList = byId<HTMLSelectElement>("file");

/** The source of the program or of a 마중 structure (DESIGN 13절), by the file a span or step names. */
const textOf = (file: string | null | undefined): string =>
  file ? (STRUCTURES.find((structure) => structure.file === file)?.source ?? "") : sourceText;

/** The structures the program uses: their link classes are in its Kotlin file (D-121). */
const usedStructures = () => STRUCTURES.filter((structure) => compiled.kotlin?.includes(`open class ${structure.name}<`));

/** The line a step is about to run, if it is in the file on screen. */
const lineHere = (step: Step | null): number | null => (step && (step.file ?? null) === viewing ? step.line : null);

/** Puts a file in the editor: the program (null) or a structure's source, which is only to read (D-114). */
function view(name: string | null): void {
  viewing = name;
  fileList.value = name ?? "";
  editor.value = textOf(name);
  editor.readOnly = name !== null;
  editor.scrollTop = 0;
  hovered = null;
  byId("file-note").textContent = name === null ? "" : "마중 자료구조는 보기만 해요. 고치려면 이어받아 재정의해요.";
  paintSource();
  paintStage();
}

/**
 * A compile error as ERRORS.md shows it (D-100): the message, the line with ^^^ under the place,
 * and what kotlinc says about the same code when that is known (D-101).
 */
function showError(): void {
  const box = byId("error");
  const error = compiled.error;
  if (!error) {
    box.replaceChildren();
    return;
  }
  const { span } = error;
  const text = textOf(span.file);
  const line = text.split("\n")[span.line - 1] ?? "";
  const width = Math.max(1, Math.min(span.end - span.start, line.length - (span.column - 1)));
  const label = `${span.file ? `${span.file} ` : ""}${span.line} | `;
  // The text before the place goes under it again, unseen, so ^^^ lines up even after wide Hangul letters.
  const gap = element("span", "gap", label + line.slice(0, span.column - 1));
  const pointer = element("pre", "pointer", `${label}${line}\n`, gap, "^".repeat(width));
  const kotlin = error.kotlin ? [element("p", "kotlin", "진짜 Kotlin에서는: ", element("code", "", error.kotlin))] : [];
  box.replaceChildren(element("span", "", error.message), pointer, ...kotlin);
}

function renderFiles(): void {
  fileList.replaceChildren(
    element("option", "", "내 코드"),
    ...STRUCTURES.map(({ name, file }) => {
      const option = element("option", "", `마중 자료구조: ${name}`);
      option.value = file;
      return option;
    }),
  );
  fileList.options[0]!.value = "";
  fileList.value = viewing ?? "";
}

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
  const line = lineHere(currentStep());
  const running = line ? lineRange(line) : null;
  if (running) marks.push({ ...running, className: "step" });
  if (hovered) marks.push({ ...hovered, className: "hover" });
  // An error in a structure's source is not on the program's lines.
  if (compiled.error && (compiled.error.span.file ?? null) === viewing) {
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

/** One link per structure, for the note above its Kotlin file: the textbook name, then Kotlin's. */
const LINK_EXAMPLE: Record<string, string> = {
  Stack: "// push = addLast.",
  Queue: "// dequeue = removeFirst.",
  Grid: "// get = items[r][c].",
  Table: "// has = containsKey.",
  Counter: "// count = getOrDefault(key, 0).",
  Heap: "// push = add.",
};

/**
 * The program as one Kotlin file (D-111): the link classes of the 마중 structures it uses, then
 * its own code, which is Kotlin as written. It downloads as .kt, or .kts for a script level.
 */
function kotlinView(kotlin: string): Node[] {
  const level = readLevel(sourceText);
  const script = level !== null && LEVELS[level - 1]?.script;
  const file = `${exampleName}.${script ? "kts" : "kt"}`;
  const save = element("button", "", `${file} 내려받기`);
  save.type = "button";
  save.addEventListener("click", () => {
    const link = element("a");
    link.href = URL.createObjectURL(new Blob([kotlin], { type: "text/plain;charset=utf-8" }));
    link.download = file;
    link.click();
    URL.revokeObjectURL(link.href);
  });
  const used = usedStructures();
  const about = used.length > 0
    ? `마중 자료구조 ${used.map((structure) => structure.name).join(", ")}이(가) 연결 클래스로 들어 있어요(파란 줄). 연산 옆 주석이 교과서 연산과 Kotlin을 이어요. 예: ${LINK_EXAMPLE[used[0]!.name] ?? ""}`
    : "마중 자료구조를 쓰지 않아서 내 코드 그대로예요.";
  const note = element("p", "note", about, " IntelliJ나 kotlinc에서 그대로 돌아요.");
  // A structure's link class is marked so it stands apart from the learner's own lines.
  let linking = false;
  const lines = kotlin.trimEnd().split("\n").map((text, index) => {
    if (/^\/\/ 마중 \w+ ↔ /.test(text)) linking = true;
    const row = element("div", linking ? "js-line linked" : "js-line", element("span", "number", String(index + 1)), element("code", "", text));
    if (linking && text === "}") linking = false;
    return row;
  });
  return [element("div", "controls", save), note, element("div", "js", ...lines)];
}

/** The generated code, with the source line each JavaScript line translates in the margin. */
function jsView(js: string, lineMap: CompileResult["lineMap"]): Node[] {
  // Lines of the structures' classes are not linked to the source on screen.
  const source = new Map(lineMap.filter((entry) => !entry.file).map((entry) => [entry.jsLine, entry.sourceLine]));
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
  if (tab === "kotlin" && compiled.kotlin) return kotlinView(compiled.kotlin);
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
  revealLine();
}

/** In the JS tab, scrolls the pane (not the page) to the running line, or to where the program starts below the runtime. */
function revealLine(): void {
  const target = stage.querySelector<HTMLElement>(".running") ?? stage.querySelector<HTMLElement>(".js-line[data-line]");
  if (!target) return;
  const pane = stage.getBoundingClientRect();
  const row = target.getBoundingClientRect();
  if (row.top < pane.top || row.bottom > pane.bottom) stage.scrollTop += row.top - pane.top - stage.clientHeight / 3;
}

/** Marks what covers the cursor or selection in the source. */
function paintStage(): void {
  const from = editor.selectionStart;
  const to = editor.selectionEnd;
  // The compile stages are the program's; a structure's source in the editor does not line up with them.
  const watching = document.activeElement === editor && viewing === null;
  const line = lineHere(currentStep());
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
    target.classList.toggle("running", !!target.dataset.line && Number(target.dataset.line) === line);
    if (!covers) continue;
    const size = end - start;
    if (innermost.length === 0 || size < innermost[0]!.size) innermost = [{ target, size }];
    else if (size === innermost[0]!.size) innermost.push({ target, size });
  }
  for (const { target } of innermost) target.classList.add("hit-inner");
}

// Run pane

/** Names that lead to each object at this step, nearest call first. */
function namesOf(step: Step): Map<number, string[]> {
  const names = new Map<number, string[]>();
  for (const frame of [...step.frames].reverse()) {
    for (const { name, value } of frame.vars) {
      if (!("ref" in value)) continue;
      const list = names.get(value.ref) ?? [];
      if (!list.includes(name)) list.push(name);
      names.set(value.ref, list);
    }
  }
  return names;
}

/**
 * Draws the objects of a step (D-85). Each object is drawn once, where it is first reached from
 * the variables, nearest call first; when it is reached again a `→ name` stands for it. Lists,
 * deques, sets and maps go by their type; objects whose class holds itself become a chain (one
 * such field) or a tree (two).
 */
class Drawing {
  private readonly cards: Map<number, Card>;
  private readonly before: Map<number, Card>;
  private readonly names: Map<number, string[]>;
  private readonly drawn = new Set<number>();

  constructor(step: Step, previous: Step | null) {
    this.cards = new Map(step.cards.map((card) => [card.id, card]));
    this.before = new Map((previous?.cards ?? []).map((card) => [card.id, card]));
    this.names = namesOf(step);
  }

  /** The cards for the variables, one for each object they reach first. */
  top(step: Step): HTMLElement[] {
    const out: HTMLElement[] = [];
    for (const frame of [...step.frames].reverse()) {
      for (const { value } of frame.vars) {
        if (!("ref" in value) || this.drawn.has(value.ref)) continue;
        const card = this.cards.get(value.ref)!;
        const names = this.names.get(card.id) ?? [];
        const key = names[0] ?? `#${card.id}`;
        const heading = element("h3", "", names.join(", "), element("small", "", `${card.type} #${card.id}`));
        const listy = (card.kind === "list" || card.kind === "deque") && !card.structure;
        if (listy) heading.append(this.viewButtons(key, card));
        out.push(element("div", "card", heading, this.draw(card.id, listy ? this.viewOf(key, card) : undefined)));
      }
    }
    return out;
  }

  private viewOf(key: string, card: Card): View {
    return views.get(key) ?? (card.kind === "deque" ? "큐" : "칸");
  }

  private viewButtons(key: string, card: Card): HTMLElement {
    const current = this.viewOf(key, card);
    return element(
      "span",
      "views",
      ...(["칸", "스택", "큐"] as const).map((view) => {
        const button = element("button", "", view);
        button.type = "button";
        button.setAttribute("aria-pressed", String(view === current));
        button.addEventListener("click", () => {
          views.set(key, view);
          renderRun();
        });
        return button;
      }),
    );
  }

  /** A value: its text, a drawing of the object it leads to, or `→ name` when that is drawn elsewhere. */
  private value(value: Value, changed = false): HTMLElement {
    if ("text" in value) return element("span", changed ? "item changed" : "item", value.text);
    const card = this.cards.get(value.ref)!;
    if (!this.drawn.has(value.ref)) {
      const drawing = this.draw(value.ref);
      // An object inside a list or a field gets a box with its id, so a `→ Task #5` elsewhere can find it.
      const plain = card.kind === "object" && !card.fields!.some((field) => field.link);
      return plain ? element("div", "link-node", element("small", "note", `${card.type} #${card.id}`), drawing) : drawing;
    }
    const label = this.names.get(value.ref)?.[0] ?? `${card.type} #${card.id}`;
    return element("span", "ref", `→ ${label}`);
  }

  private draw(id: number, view?: View): HTMLElement {
    const card = this.cards.get(id)!;
    this.drawn.add(id);
    const old = this.before.get(id);
    const differs = (now: Value | undefined, was: Value | undefined) =>
      !!old && (!was || JSON.stringify(now) !== JSON.stringify(was));
    switch (card.kind) {
      case "list":
      case "deque":
      case "values":
      case "pq":
        return this.cells(card, view ?? "칸", (i) => differs(card.items![i], old?.items?.[i]));
      case "set": {
        const items = card.items!.map((item) => this.value(item, !!old && !old.items!.some((was) => JSON.stringify(was) === JSON.stringify(item))));
        return element("div", "set", "{", ...(items.length > 0 ? items : [element("span", "empty", "비어 있음")]), "}");
      }
      case "map": {
        if (card.entries!.length === 0) return element("span", "empty", "비어 있음");
        const rows = card.entries!.map(([key, value]) => {
          const was = old?.entries?.find(([k]) => JSON.stringify(k) === JSON.stringify(key))?.[1];
          return element("tr", "", element("td", "", this.value(key)), element("td", "", this.value(value, differs(value, was))));
        });
        return element("table", "map", ...rows);
      }
      case "object": {
        if (card.structure) return this.structure(card);
        const links = card.fields!.filter((field) => field.link).length;
        if (links === 1) return this.chain(id);
        if (links >= 2) return this.tree(id);
        return this.props(card);
      }
    }
  }

  /**
   * A 마중 structure (DESIGN 13절, D-116): what it holds, drawn the textbook way: a stack upright
   * with its top, a queue with its front and back, a table, a grid, a heap as a tree. Fields of
   * a class that inherits it (a SumStack's sum) come under it.
   */
  private structure(card: Card): HTMLElement {
    // The link class keeps its Kotlin collection in `items` (Grid's rows and cols come before it).
    const held = card.fields!.find((field) => field.name === "items")!;
    const own = card.fields!.filter((field) => field !== held);
    const old = this.before.get(card.id);
    const inner = "ref" in held!.value ? this.cards.get(held!.value.ref) : undefined;
    let body: HTMLElement;
    if (!inner) {
      body = this.value(held!.value);
    } else {
      this.drawn.add(inner.id);
      const was = this.before.get(inner.id);
      const changed = (i: number) => !!was && JSON.stringify(inner.items?.[i]) !== JSON.stringify(was.items?.[i]);
      switch (card.structure) {
        case "Stack":
          body = this.cells(inner, "스택", changed);
          break;
        case "Queue":
          body = this.cells(inner, "큐", changed);
          break;
        case "Grid":
          body = this.grid(inner);
          break;
        case "Heap":
          body = this.heap(inner, changed);
          break;
        default:
          this.drawn.delete(inner.id);
          body = this.draw(inner.id);
      }
    }
    const props = own.map(({ name, value }) => {
      const was = old?.fields?.find((field) => field.name === name)?.value;
      const changed = !!old && JSON.stringify(was) !== JSON.stringify(value) && "text" in value;
      return element("div", changed ? "prop changed" : "prop", element("b", "", name), this.value(value));
    });
    return element("div", "structure", body, ...(props.length > 0 ? [element("div", "props", ...props)] : []));
  }

  /** A Grid's rows of cells, with row and column numbers. */
  private grid(rows: Card): HTMLElement {
    const lines = rows.items!.map((row, r) => {
      const line = "ref" in row ? this.cards.get(row.ref)! : null;
      if (line) this.drawn.add(line.id);
      const was = line ? this.before.get(line.id) : undefined;
      const cells = (line?.items ?? []).map((item, c) =>
        element("td", "", this.value(item, !!was && JSON.stringify(item) !== JSON.stringify(was.items?.[c]))),
      );
      return element("tr", "", element("th", "", String(r)), ...cells);
    });
    const width = Math.max(0, ...rows.items!.map((row) => ("ref" in row ? (this.cards.get(row.ref)?.items?.length ?? 0) : 0)));
    const head = element("tr", "", element("th", ""), ...Array.from({ length: width }, (_, c) => element("th", "", String(c))));
    return element("table", "grid", head, ...lines);
  }

  /** A Heap's array as the tree it stands for: the children of i are 2i+1 and 2i+2. The root comes out next. */
  private heap(queue: Card, changed: (i: number) => boolean): HTMLElement {
    const items = queue.items!;
    if (items.length === 0) return element("span", "empty", "비어 있음");
    const at = (i: number): HTMLElement => {
      const kids = [2 * i + 1, 2 * i + 2].filter((k) => k < items.length).map((k) => element("div", "tree", at(k)));
      const node = element("div", "link-node", this.value(items[i]!, changed(i)));
      const top = i === 0 ? [element("div", "tags", element("small", "", "맨 위 (다음에 나와요)"))] : [];
      return element("div", "tree", element("div", "", ...top, node), ...(kids.length > 0 ? [element("div", "branches", ...kids)] : []));
    };
    return at(0);
  }

  /** A list as cells, a stack (last on top) or a queue (front on the left). */
  private cells(card: Card, view: View, changed: (i: number) => boolean): HTMLElement {
    const items = card.items!;
    if (items.length === 0) return element("span", "empty", "비어 있음");
    const last = items.length - 1;
    const label = (i: number) => {
      if (card.kind === "pq") return i === 0 ? "맨 앞" : "";
      if (view === "스택") return i === last ? "맨 위" : "";
      if (view === "큐") return i === 0 && i === last ? "앞·뒤" : i === 0 ? "앞" : i === last ? "뒤" : "";
      return String(i);
    };
    const list = element(
      "ol",
      view === "스택" ? "cells stack" : "cells",
      ...items.map((item, i) => element("li", "cell", this.value(item, changed(i)), element("small", "", label(i)))),
    );
    return card.kind === "pq" ? element("div", "", list, element("p", "note small", "힙 배열: 맨 앞이 다음에 나와요")) : list;
  }

  /** An object's fields, top to bottom. */
  private props(card: Card): HTMLElement {
    const old = this.before.get(card.id);
    const fields = card.fields!.map(({ name, value }) => {
      const was = old?.fields?.find((field) => field.name === name)?.value;
      const changed = !!old && JSON.stringify(was) !== JSON.stringify(value) && "text" in value;
      return element("div", changed ? "prop changed" : "prop", element("b", "", name), this.value(value));
    });
    return element("div", "props", ...(fields.length > 0 ? fields : [element("span", "empty", "필드 없음")]));
  }

  /** One node of a list or a tree: the names on it, then its fields other than the links. */
  private node(card: Card): HTMLElement {
    const names = this.names.get(card.id) ?? [];
    const fields = card.fields!.filter((field) => !field.link);
    const body =
      fields.length === 1
        ? this.value(fields[0]!.value)
        : element("div", "props", ...fields.map(({ name, value }) => element("div", "prop", element("b", "", name), this.value(value))));
    return element(
      "div",
      "",
      element("div", "tags", ...names.map((name) => element("small", "", name))),
      element("div", names.length > 0 ? "link-node named" : "link-node", body),
    );
  }

  /** Nodes that each lead to the next: a linked list. */
  private chain(id: number): HTMLElement {
    const row = element("div", "chain");
    let at: Value = { ref: id };
    let first = true;
    while ("ref" in at && (first || !this.drawn.has(at.ref))) {
      first = false;
      const card: Card = this.cards.get(at.ref)!;
      this.drawn.add(card.id);
      row.append(this.node(card), element("span", "arrow", "→"));
      at = card.fields!.find((field: { link: boolean }) => field.link)!.value;
    }
    row.append("text" in at ? element("span", "empty", at.text) : this.value(at));
    return row;
  }

  /** Nodes with two or more children: a tree, children side by side under their parent. */
  private tree(id: number): HTMLElement {
    const card = this.cards.get(id)!;
    this.drawn.add(id);
    const children = card.fields!
      .filter((field) => field.link)
      .map(({ name, value }) => {
        const child =
          "text" in value ? element("span", "none", "·") : this.drawn.has(value.ref) ? this.value(value) : this.tree(value.ref);
        return element("div", "tree", element("small", "note", name), child);
      });
    return element("div", "tree", this.node(card), element("div", "branches", ...children));
  }
}

function stopRun(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  worker?.terminate();
  worker = null;
}

function renderRun(): void {
  const step = currentStep();
  const count = trace?.steps.length ?? 0;
  byId("position").textContent = step ? `걸음 ${position + 1} / ${count}` : "";
  byId<HTMLButtonElement>("run").disabled = !compiled.js;
  byId<HTMLButtonElement>("play").disabled = !compiled.js;
  byId("play").textContent = playing === null ? "자동 재생" : "멈춤";
  for (const [id, disabled] of [
    ["first", position <= 0],
    ["back", position <= 0],
    ["forward", position >= count - 1],
    ["last", position >= count - 1],
  ] as const) {
    byId<HTMLButtonElement>(id).disabled = !step || disabled;
  }

  const lines = textOf(step?.file);
  const text = step?.line ? lines.split("\n")[step.line - 1]?.trim() : null;
  const place = step?.file ? `${step.file} ${step?.line}` : String(step?.line);
  byId("now").textContent = !step ? "" : step.line ? `${place}: ${text}` : "끝";
  // Before the last step only what had been printed by then; at the last, everything.
  const last = !!trace && position >= count - 1;
  byId("output").textContent = trace ? (last ? trace.output : trace.output.slice(0, step?.printed ?? 0)).join("\n") : "";
  // The error belongs to the last step that was reached.
  byId("run-error").textContent = trace?.error && last ? trace.error : "";

  const frames = [...(step?.frames ?? [])].reverse();
  byId("variables").replaceChildren(
    ...frames.map((frame, index) =>
      element(
        "div",
        index === 0 ? "frame current" : "frame",
        element("h3", "", frame.name),
        ...(frame.vars.length > 0
          ? frame.vars.map(({ name, type, value }) =>
              element("div", "", `${name}`, element("span", "type", `: ${type}`), ` = ${"text" in value ? value.text : `→ #${value.ref}`}`),
            )
          : [element("div", "note", "아직 없음")]),
      ),
    ),
  );

  const drawing = step ? new Drawing(step, position > 0 ? trace!.steps[position - 1]! : null) : null;
  const cards = step && drawing ? drawing.top(step) : [];
  const none = step && cards.length === 0 ? [element("p", "note", "아직 변수가 가리키는 객체가 없어요.")] : [];
  byId("cards").replaceChildren(...cards, ...none);
}

/** Shows another step, and keeps its source line in view. */
function goTo(index: number): void {
  if (!trace) return;
  position = Math.max(0, Math.min(index, trace.steps.length - 1));
  // The editor follows the step into a structure's source and back.
  const file = currentStep()?.file ?? null;
  if (file !== viewing) view(file);
  const line = lineHere(currentStep());
  if (line) {
    const height = parseFloat(getComputedStyle(editor).lineHeight);
    const top = (line - 1) * height;
    if (top < editor.scrollTop || top + height * 2 > editor.scrollTop + editor.clientHeight) {
      editor.scrollTop = Math.max(0, top - editor.clientHeight / 2);
    }
  }
  paintSource();
  paintStage();
  revealLine();
  renderRun();
}

function finished(result: RunResult, then: () => void): void {
  stopRun();
  trace = result;
  position = 0;
  byId("status").textContent = result.truncated
    ? `걸음이 ${STEP_LIMIT.toLocaleString()}개를 넘어서 앞의 ${STEP_LIMIT.toLocaleString()}걸음만 보여 줘요. 출력은 끝까지 나왔어요.`
    : "끝까지 실행했어요. ⏮로 처음부터 한 걸음씩 볼 수 있어요.";
  if (result.steps.length === 0) {
    byId("run-error").textContent = result.error ?? "";
    byId("output").textContent = result.output.join("\n");
    return;
  }
  then();
}

/**
 * Runs the program, with its steps recorded, in a worker; stops it once it takes too long (D-86).
 * `then` gets to show the result: the first step, or the last.
 */
function start(then: () => void = () => goTo(Infinity)): void {
  const traced = compile(sourceText, { trace: true });
  if (!traced.js) return;
  stopRun();
  pause();
  const running = new Worker("./worker.js", { type: "module" });
  worker = running;
  byId("status").textContent = "실행하는 중…";
  running.onmessage = (event: MessageEvent<RunResult>) => finished(event.data, then);
  running.onerror = (event) => {
    stopRun();
    byId("status").textContent = "";
    byId("run-error").textContent = `실행하지 못했어요. ${event.message}`;
  };
  timer = setTimeout(() => {
    stopRun();
    trace = null;
    renderRun();
    byId("status").textContent = "";
    byId("run-error").textContent = `${TIME_LIMIT / 1000}초가 지나도 끝나지 않아 멈췄어요. 끝나지 않는 반복이 있는지 확인해 보세요.`;
  }, TIME_LIMIT);
  running.postMessage(traced.js);
}

function pause(): void {
  if (playing === null) return;
  clearInterval(playing);
  playing = null;
  renderRun();
}

/** Steps forward on a timer, from the start again when the run is already over. */
function play(): void {
  const go = () => {
    if (!trace || trace.steps.length === 0) return;
    playing = setInterval(() => {
      goTo(position + 1);
      if (position >= trace!.steps.length - 1) pause();
    }, REPLAY_INTERVAL);
    renderRun();
  };
  if (!trace) return start(() => {
    goTo(0);
    go();
  });
  if (position >= trace.steps.length - 1) goTo(0);
  go();
}

// Events

/** Compiles the source again. An earlier run no longer matches it, so it is dropped. */
function refresh(): void {
  stopRun();
  if (playing !== null) clearInterval(playing);
  playing = null;
  trace = null;
  position = 0;
  compiled = compile(sourceText);
  hovered = null;
  showError();
  const level = readLevel(sourceText);
  levelList.value = level === null ? "" : String(level);
  paintSource();
  renderStage();
  renderRun();
  byId("run-error").textContent = "";
  const used = usedStructures();
  const note = used.length > 0 ? ` 마중 자료구조(${used.map((structure) => structure.name).join(", ")})와 함께 컴파일해요.` : "";
  byId("status").textContent = (compiled.js ? "실행하면 한 걸음씩 볼 수 있어요." : "오류를 고치면 실행할 수 있어요.") + note;
}

editor.addEventListener("input", () => {
  if (viewing !== null) return;
  sourceText = editor.value;
  refresh();
});
fileList.addEventListener("change", () => view(fileList.value === "" ? null : fileList.value));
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

byId("play").addEventListener("click", () => (playing === null ? play() : pause()));
// Any other control takes over from automatic replay.
for (const [id, action] of [
  ["run", () => start()],
  ["first", () => goTo(0)],
  ["back", () => goTo(position - 1)],
  ["forward", () => goTo(position + 1)],
  ["last", () => goTo(Infinity)],
] as const) {
  byId(id).addEventListener("click", () => {
    pause();
    action();
  });
}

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
  sourceText = withLevel(sourceText, Number(levelList.value));
  if (viewing === null) editor.value = sourceText;
  refresh();
});

async function loadExamples(): Promise<void> {
  const response = await fetch("./examples.json");
  if (!response.ok) throw new Error(`examples.json: ${response.status}`);
  const { examples } = (await response.json()) as { examples: Example[] };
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
    const example = examples[exampleList.selectedIndex];
    sourceText = example?.source ?? "";
    exampleName = example?.name ?? "majung";
    renderFiles();
    view(null);
    refresh();
  };
  exampleList.addEventListener("change", show);
  show();
}

refresh();
loadExamples().catch((error) => {
  byId("error").textContent = `예제를 불러오지 못했습니다. ${error}`;
});
