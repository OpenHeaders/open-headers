/**
 * The elements a source file draws, each with the tags it stands inside —
 * for the suites that say where an app stands one of its providers.
 */

import fs from 'node:fs';
import ts from 'typescript';

export interface StoodElement {
  tag: string;
  /** The tags of the elements it stands inside, outermost first. */
  inside: string[];
  attributes: string;
}

/** Every element of a source file, with the tags it stands inside. */
export function elementsOf(file: string): StoodElement[] {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found: StoodElement[] = [];
  const visit = (node: ts.Node, inside: string[]): void => {
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText();
      found.push({ tag, inside, attributes: node.openingElement.attributes.getText() });
      ts.forEachChild(node, (child) => visit(child, [...inside, tag]));
      return;
    }
    if (ts.isJsxSelfClosingElement(node)) {
      found.push({ tag: node.tagName.getText(), inside, attributes: node.attributes.getText() });
    }
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(source, []);
  return found;
}
