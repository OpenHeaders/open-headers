/**
 * What the tab body hands a tab it mounts, read by a parse of the mount.
 * No unit suite mounts the tab body, so a hand-over no page can drive is
 * held by what its mount says.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';

const TAB_BODY = path.resolve(__dirname, '../../../../packages/ui/src/workbench/components/shell/WorkbenchTabBody.tsx');

/** What each mount of `tag` hands as `attribute`, as written; `null` where a mount hands none. */
export function handedByTheTabBody(tag: string, attribute: string): Array<string | null> {
  const source = ts.createSourceFile(
    TAB_BODY,
    fs.readFileSync(TAB_BODY, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const handed: Array<string | null> = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && node.tagName.getText(source) === tag) {
      const found = node.attributes.properties.find(
        (each): each is ts.JsxAttribute => ts.isJsxAttribute(each) && each.name.getText(source) === attribute,
      );
      const value = found?.initializer;
      handed.push(
        value !== undefined && ts.isJsxExpression(value) && value.expression !== undefined
          ? value.expression.getText(source)
          : null,
      );
    }
    node.forEachChild(visit);
  };
  visit(source);
  return handed;
}
