import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// A label with no `htmlFor` and no field inside it names nothing for a screen
// reader. The lint rule skips labels that contain an expression, so those are
// caught here (app#646).
const ROOT = join(process.cwd(), "src");

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === "__tests__" ? [] : tsxFiles(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

/** True when the element holds a field, or a component that may be one. */
function holdsControl(node: ts.Node): boolean {
  if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
    const tag = node.tagName.getText();
    if (/^(input|select|textarea|button|[A-Z].*(Input|Select|Field|Toggle))$/.test(tag))
      return true;
  }
  if (ts.isJsxExpression(node) && node.expression?.getText() === "children")
    return true;
  return ts.forEachChild(node, (child) => holdsControl(child) || undefined) ?? false;
}

function unlinkedLabels(path: string): string[] {
  const source = readFileSync(path, "utf8");
  if (!source.includes("<label")) return [];
  const file = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isJsxElement(node) &&
      node.openingElement.tagName.getText() === "label"
    ) {
      const linked = node.openingElement.attributes.properties.some(
        (p) =>
          ts.isJsxSpreadAttribute(p) || p.name?.getText() === "htmlFor",
      );
      if (!linked && !node.children.some(holdsControl)) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart());
        found.push(`${path.slice(ROOT.length + 1)}:${line + 1}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe("form labels", () => {
  it("every label is linked to its field", () => {
    expect(tsxFiles(ROOT).flatMap(unlinkedLabels)).toEqual([]);
  }, 30_000);
});
