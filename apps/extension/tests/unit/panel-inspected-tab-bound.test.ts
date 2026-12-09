/**
 * Where the panel's app stands what is bound to the inspected tab.
 *
 * The panel's streams, its Debug mode state and its open documents take
 * their tab at mount. A panel in a window of its own can be pointed at
 * another tab, so that part is keyed by the tab and mounts again — while
 * the window's own view state, and every provider of the workspace around
 * it, stand above the key and stay.
 */

import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const PANEL_APP = path.resolve(__dirname, '../../../../packages/ui/src/panel/App.tsx');
const PANEL_ENTRY = path.resolve(__dirname, '../../src/panel/index.tsx');

interface StoodElement {
  tag: string;
  /** The tags of the elements it stands inside, outermost first. */
  inside: string[];
  attributes: string;
}

/** Every element of a source file, with the tags it stands inside. */
function elementsOf(file: string): StoodElement[] {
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

const KEYED = 'PanelContentReady';

describe("where the panel's app stands what is bound to the inspected tab", () => {
  const elements = elementsOf(PANEL_APP);
  const keyed = elements.filter(({ tag }) => tag === KEYED);
  const source = fs.readFileSync(PANEL_APP, 'utf8');

  it('keys one element by the inspected tab', () => {
    expect(keyed).toHaveLength(1);
    expect(keyed[0].attributes).toContain("key={inspectedTabId ?? 'none'}");
    expect(elements.filter(({ attributes }) => attributes.includes('key={inspectedTabId'))).toHaveLength(1);
  });

  it("stands the tab's Debug mode offer inside it, where the tab's reload is known", () => {
    expect(elements.filter(({ tag }) => tag === 'OwnBodyCaptureProvider')).toHaveLength(1);
    const content = source.slice(source.indexOf(`function ${KEYED}(`));
    expect(content).toContain('<OwnBodyCaptureProvider ');
    expect(content).toContain('onReloadPage={reloadPage}');
  });

  it("stands it under the window's own view state", () => {
    const owner = source.slice(source.indexOf('function PanelContent('), source.indexOf(`function ${KEYED}(`));
    expect(owner).toMatch(/usePanelEditingScopeViewState\s*\(\s*\)/);
    expect(owner).toContain(`<${KEYED} key=`);
  });

  it.each([
    'AwarenessIdentityProvider',
    'RuleProvider',
    'EnvironmentProvider',
    'WorkspaceVariablesProvider',
    'RequestsProvider',
    'PanelOffersProviders',
    'RulePopoverProvider',
    'ColumnWidthsProvider',
  ])("keeps %s above the content's owner", (tag) => {
    const above = elements.filter((element) => element.tag === tag);
    expect(above).toHaveLength(1);
    expect(above[0].inside).not.toContain(KEYED);
    expect(elements.find((element) => element.tag === 'PanelContent')?.inside).toContain(tag);
  });

  it('keeps the responsive width above it', () => {
    expect(keyed[0].inside).toEqual(['PanelResponsiveProvider']);
  });

  it('is handed the tab by the app, which takes it from its host', () => {
    const content = elements.filter(({ tag }) => tag === 'PanelContent');
    expect(content[0].attributes).toContain('inspectedTabId={inspectedTabId ?? null}');
  });
});

describe("the extension's panel page", () => {
  const source = fs.readFileSync(PANEL_ENTRY, 'utf8');

  it('hands the app the tab it inspects, and hears it change', () => {
    expect(source).toContain('useSyncExternalStore(observeInspectedTabId, inspectedTabId)');
    const apps = elementsOf(PANEL_ENTRY).filter(({ tag }) => tag === 'App');
    expect(apps).toHaveLength(1);
    expect(apps[0].attributes).toContain('inspectedTabId={tabId}');
  });

  it('keeps to the tab its hold names, from its start', () => {
    expect(source).toContain("import { startHeldTab } from '@/panel/held-tab';");
    expect(source).toMatch(/^startHeldTab\(\);$/m);
  });
});
