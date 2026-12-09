/**
 * Where a source file names its writes: each use of a write function,
 * with the named declarations it sits inside. Read by a parse, for the
 * write-ask ratchet's named rows.
 *
 * A write function is a named import of a write client, a function
 * taken off a mutator hook's result, or one of the writes a provider's
 * hook hands out — taken by name, or off a variable that keeps the
 * hook's whole result. A variable that is a pick between writes is a
 * write too, under its own name.
 */

import * as fs from 'node:fs';
import ts from 'typescript';

export interface WriteSources {
  /** Modules whose named imports are write functions. */
  readonly clients: RegExp;
  /** Modules whose hooks hand out write functions alone. */
  readonly mutators: RegExp;
  /** A provider's hook, and the writes among what it hands out. */
  readonly byProviderHook: ReadonlyMap<string, readonly string[]>;
}

export interface WriteReference {
  /** The write, by the name it is used under. */
  readonly name: string;
  /** The module or the hook it came from. */
  readonly from: string;
  readonly line: number;
  /** The named declarations around the use, outermost first. */
  readonly within: readonly string[];
}

/** What a hook's result holds: every function a write, or the named ones. */
interface HandedOut {
  readonly from: string;
  readonly writes: readonly string[] | 'all';
}

function isWrite(handed: HandedOut, name: string): boolean {
  return handed.writes === 'all' || handed.writes.includes(name);
}

/** Whether an identifier names its parent rather than reading a value. */
function namesItsParent(node: ts.Identifier): boolean {
  const parent = node.parent;
  if (ts.isBindingElement(parent)) return true;
  if (ts.isShorthandPropertyAssignment(parent)) return false;
  return (
    (ts.isPropertyAccessExpression(parent) ||
      ts.isPropertyAssignment(parent) ||
      ts.isPropertySignature(parent) ||
      ts.isMethodSignature(parent) ||
      ts.isPropertyDeclaration(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isParameter(parent) ||
      ts.isVariableDeclaration(parent) ||
      ts.isFunctionDeclaration(parent) ||
      ts.isJsxAttribute(parent)) &&
    parent.name === node
  );
}

export function writeReferences(file: string, sources: WriteSources): WriteReference[] {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const writes = new Map<string, string>();
  const hooks = new Map<string, HandedOut>(
    [...sources.byProviderHook].map(([hook, handed]) => [hook, { from: hook, writes: handed }]),
  );
  const holders = new Map<string, HandedOut>();
  const references: WriteReference[] = [];

  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const bindings = statement.importClause?.namedBindings;
    if (statement.importClause?.isTypeOnly || !bindings || !ts.isNamedImports(bindings)) continue;
    const from = statement.moduleSpecifier.text;
    for (const element of bindings.elements) {
      if (element.isTypeOnly) continue;
      if (sources.clients.test(from)) writes.set(element.name.text, from);
      else if (sources.mutators.test(from)) hooks.set(element.name.text, { from, writes: 'all' });
    }
  }

  /** What an expression holds, when it is a hook's call or a variable kept from one. */
  const handedBy = (expression: ts.Expression): HandedOut | undefined => {
    if (ts.isIdentifier(expression)) return holders.get(expression.text);
    return ts.isCallExpression(expression) && ts.isIdentifier(expression.expression)
      ? hooks.get(expression.expression.text)
      : undefined;
  };

  /** The source of a pick between writes, when the expression is nothing else. */
  const pickOfWrites = (expression: ts.Expression): string | undefined => {
    if (ts.isParenthesizedExpression(expression)) return pickOfWrites(expression.expression);
    if (ts.isIdentifier(expression)) return writes.get(expression.text);
    if (!ts.isConditionalExpression(expression)) return undefined;
    const whenTrue = pickOfWrites(expression.whenTrue);
    return whenTrue !== undefined && pickOfWrites(expression.whenFalse) !== undefined ? whenTrue : undefined;
  };

  const record = (name: string, from: string, at: ts.Node, within: readonly string[]): void => {
    references.push({ name, from, line: source.getLineAndCharacterOfPosition(at.getStart(source)).line + 1, within });
  };

  const visit = (node: ts.Node, within: readonly string[]): void => {
    if (ts.isImportDeclaration(node)) return;

    if (ts.isVariableDeclaration(node) && node.initializer) {
      const handed = handedBy(node.initializer);
      if (handed && ts.isObjectBindingPattern(node.name)) {
        for (const element of node.name.elements) {
          if (!ts.isIdentifier(element.name)) continue;
          const taken = element.propertyName ?? element.name;
          if (ts.isIdentifier(taken) && isWrite(handed, taken.text)) writes.set(element.name.text, handed.from);
        }
        visit(node.initializer, within);
        return;
      }
      if (ts.isIdentifier(node.name)) {
        if (handed) holders.set(node.name.text, handed);
        const picked = pickOfWrites(node.initializer);
        if (picked !== undefined) {
          writes.set(node.name.text, picked);
          return;
        }
        visit(node.initializer, [...within, node.name.text]);
        return;
      }
    }

    if (ts.isFunctionDeclaration(node) && node.name) {
      const inside = [...within, node.name.text];
      ts.forEachChild(node, (child) => visit(child, inside));
      return;
    }

    if (ts.isPropertyAccessExpression(node)) {
      const holder = handedBy(node.expression);
      if (holder && isWrite(holder, node.name.text)) record(node.name.text, holder.from, node, within);
    }

    if (ts.isIdentifier(node) && !namesItsParent(node)) {
      const from = writes.get(node.text);
      if (from !== undefined) record(node.text, from, node, within);
    }

    ts.forEachChild(node, (child) => visit(child, within));
  };

  visit(source, []);
  return references;
}
