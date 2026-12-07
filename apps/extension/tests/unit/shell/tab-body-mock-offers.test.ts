/**
 * The tab body's hand-over to a mock's tab, read by a parse of the mount:
 * every `MockEditorTab` the tab body mounts is handed, as what the
 * workspace's server answers the person, the shell's own answer
 * (`editorOffers.mockAtServer`) and nothing worked out on the way.
 *
 * No page drives this hand-over: a mock runs at no server a driven page
 * can reach, so the mount is held here.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const TAB_BODY = path.resolve(
  __dirname,
  '../../../../../packages/ui/src/workbench/components/shell/WorkbenchTabBody.tsx',
);

/** What each mount of `tag` hands as `attribute`, as written; `null` where a mount hands none. */
function handedTo(tag: string, attribute: string): Array<string | null> {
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

describe('the tab body’s mount of a mock’s tab', () => {
  it('hands it the shell’s answer about the workspace’s server, as it came', () => {
    expect(handedTo('MockEditorTab', 'serverRunOffers')).toEqual(['editorOffers.mockAtServer']);
  });

  it('is read by a parse that finds what a mount is handed', () => {
    expect(handedTo('MockEditorTab', 'mockUid')).toEqual(['tab.mockUid']);
    expect(handedTo('MockEditorTab', 'noSuchInput')).toEqual([null]);
  });
});
