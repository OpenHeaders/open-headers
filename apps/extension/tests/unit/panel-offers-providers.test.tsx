/**
 * The DevTools panel's one read of what the person may write, and where
 * the panel's app stands it.
 *
 * Pins:
 *   - the read asks about the workspace it is handed and no other;
 *   - the answers reach the toolbar's two lists, the cards and the Files
 *     rows: none for a read-only member, every one for who holds
 *     everything, a person's own in between;
 *   - while the page does not know yet, no write is handed down but a
 *     rule's switch and a new rule's roads, which are left as they were;
 *   - the panel's app stands the read above the cards' host and the
 *     panel's content, on the active workspace. The app's file holds the
 *     whole panel and no suite mounts it, so this is read off its source.
 */

import * as fs from 'node:fs';
import path from 'node:path';
import type { WorkspaceAct } from '@openheaders/core/identity';
import { usePanelOffers } from '@openheaders/ui/panel/offers/PanelOffersContext';
import { PanelOffersProviders } from '@openheaders/ui/panel/offers/PanelOffersProviders';
import { type PanelOffers, panelOffersOf } from '@openheaders/ui/panel/offers/panel-offers';
import { type HeldActs, heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { useFileOffers } from '@openheaders/ui/workbench/offers/FileOffersContext';
import { type FileOffers, fileOffersOf } from '@openheaders/ui/workbench/offers/file-offers';
import { useVariableOffers } from '@openheaders/ui/workbench/offers/VariableOffersContext';
import { type VariableOffers, variableOffersOf } from '@openheaders/ui/workbench/offers/variable-offers';
import { cleanup, render } from '@testing-library/react';
import type React from 'react';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../helpers/held-acts';
import { everyPlace, offered } from '../helpers/offered-answers';

interface Answers {
  toolbar: PanelOffers;
  cards: VariableOffers;
  files: FileOffers;
}

const { page } = vi.hoisted(() => {
  /** The person at the page, and every workspace the read asked about. */
  const page: { held: HeldActs | null; asked: (string | null)[] } = { held: null, asked: [] };
  return { page };
});

vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => {
    page.asked.push(workspaceId);
    if (!page.held) throw new Error('no person at the page');
    return page.held;
  },
}));

let seen: Answers | null = null;

/** Where the toolbar, a card and a Files row stand: a reader of the answers handed down. */
const Below: React.FC = () => {
  seen = { toolbar: usePanelOffers(), cards: useVariableOffers(), files: useFileOffers() };
  return null;
};

function openPanelAs(person: HeldActs): Answers {
  page.held = person;
  render(
    <PanelOffersProviders workspaceId="workspace-team">
      <Below />
    </PanelOffersProviders>,
  );
  if (!seen) throw new Error('nothing was drawn below the read');
  return seen;
}

const KEEPS_ENVIRONMENTS: readonly WorkspaceAct[] = ['workspace:read', 'environment:create', 'environment:update'];

beforeEach(() => {
  seen = null;
  page.held = null;
  page.asked = [];
});

afterEach(cleanup);

describe("the DevTools panel's one read of what the person may write", () => {
  it('asks about the workspace it is handed and no other', () => {
    openPanelAs(A_PERSON_WHO_ONLY_READS);

    expect(page.asked.length).toBeGreaterThan(0);
    expect(new Set(page.asked)).toEqual(new Set(['workspace-team']));
  });

  it('hands a read-only member no write: at the toolbar, on a card, in the Files rows', () => {
    const answers = openPanelAs(A_PERSON_WHO_ONLY_READS);

    expect(offered(answers)).toEqual([]);
  });

  it('hands who holds everything every write', () => {
    const answers = openPanelAs(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(answers)).toEqual(everyPlace(answers));
  });

  it('hands down a rule\'s switch, a new rule\'s roads and "Add to Mock" alone while the page does not know yet what the person holds', () => {
    const answers = openPanelAs(
      heldActsOfKey(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: 'workspace-team' })),
    );

    expect(offered(answers)).toEqual(['toolbar.addToMock', 'toolbar.createRule', 'toolbar.switchRule']);
  });

  it("hands down the person's own answers: who keeps environments alone", () => {
    const person = aPersonWhoHolds(KEEPS_ENVIRONMENTS);

    const answers = openPanelAs(person);

    expect(answers).toEqual({
      toolbar: panelOffersOf(person),
      cards: variableOffersOf(person),
      files: fileOffersOf(person),
    });
    expect(offered(answers)).toEqual(['cards.save.environment', 'cards.save.workspace', 'toolbar.createEnvironment']);
  });
});

const PANEL_APP = path.resolve(__dirname, '../../../../packages/ui/src/panel/App.tsx');

interface StoodElement {
  tag: string;
  /** The tags of the elements it stands inside, outermost first. */
  inside: string[];
  element: ts.JsxElement | ts.JsxSelfClosingElement;
}

function tagOf(element: ts.JsxElement): string {
  return element.openingElement.tagName.getText();
}

/** Every element of the panel app's source, with the tags it stands inside. */
function elementsOfThePanelApp(): StoodElement[] {
  const source = ts.createSourceFile(
    PANEL_APP,
    fs.readFileSync(PANEL_APP, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found: StoodElement[] = [];
  const visit = (node: ts.Node, inside: string[]): void => {
    if (ts.isJsxElement(node)) {
      found.push({ tag: tagOf(node), inside, element: node });
      ts.forEachChild(node, (child) => visit(child, [...inside, tagOf(node)]));
      return;
    }
    if (ts.isJsxSelfClosingElement(node)) found.push({ tag: node.tagName.getText(), inside, element: node });
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(source, []);
  return found;
}

describe("where the panel's app stands the read", () => {
  const elements = elementsOfThePanelApp();
  const mounts = elements.filter(({ tag }) => tag === 'PanelOffersProviders');

  it('stands it once, on the active workspace', () => {
    expect(mounts).toHaveLength(1);
    const [{ element }] = mounts;
    const attributes = ts.isJsxElement(element) ? element.openingElement.attributes : element.attributes;
    expect(attributes.getText()).toBe('workspaceId={workspaceId}');
    expect(fs.readFileSync(PANEL_APP, 'utf8')).toContain('const workspaceId = useActiveWorkspaceId();');
  });

  it.each([
    ["the cards' host", 'VariablePopoverProvider'],
    ["the rule popovers' host", 'RulePopoverProvider'],
    ["the panel's content", 'PanelContent'],
  ])('stands it above %s', (_what, tag) => {
    const below = elements.filter((element) => element.tag === tag);

    expect(below).toHaveLength(1);
    expect(below[0].inside).toContain('PanelOffersProviders');
  });
});
