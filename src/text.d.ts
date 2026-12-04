// Bun imports a file `with { type: "text" }` as its contents (src/structures.ts).
declare module "*.kt" {
  const text: string;
  export default text;
}
