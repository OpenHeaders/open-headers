// @vitest-environment jsdom
/**
 * The cards on a `{{reference}}`, by what the person may write: the
 * variable card and "Set as new variable".
 *
 * Pins:
 *   - a kept value whose place is not held is shown in a field that
 *     cannot be typed into, with no Save; held, it is typed over and
 *     saved, as it is on a surface that hands the cards no answers;
 *   - a collection's value is held by the tree its collection is in;
 *   - a Vault secret is typed over and saved by a read-only member;
 *   - a new variable goes only to a place held: "Add to" lists the Vault
 *     alone for a read-only member, and a reference locked to a place
 *     not held has no field to type into and no Save.
 */

import type { Collection, Variable } from '@openheaders/core/types';
import type { VariableCandidate, VariableLookupResult } from '@openheaders/ui/shared/hooks/variables/useVariableLookup';
import SetAsVariablePopover from '@openheaders/ui/workbench/components/template-input/SetAsVariablePopover';
import VariableHoverPopover from '@openheaders/ui/workbench/components/template-input/VariableHoverPopover';
import { VariableOffersProvider } from '@openheaders/ui/workbench/offers/VariableOffersContext';
import { type VariableOffers, variableOffersOf } from '@openheaders/ui/workbench/offers/variable-offers';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import '../../helpers/resize-observer';

const h = vi.hoisted(() => ({
  lookup: null as VariableLookupResult | null,
  ruleCollections: [] as Collection[],
  requestCollections: [] as Collection[],
}));

vi.mock('@openheaders/ui/shared/hooks/variables/useVariableLookup', () => ({
  useVariableLookup: () => h.lookup,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRules', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/shared/hooks/readers/useRules')>();
  return { ...actual, useRules: () => ({ ...actual.useRules(), localCollections: h.ruleCollections }) };
});

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/shared/hooks/readers/useRequests')>();
  return { ...actual, useRequests: () => ({ ...actual.useRequests(), collections: h.requestCollections }) };
});

const TOKEN: Variable = { uid: 'var-token', name: 'token', value: 'first', type: 'default' };

const aCollection = (uid: string, path: string): Collection => ({
  schemaVersion: 5,
  uid,
  path,
  name: uid,
  variables: [TOKEN],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
});

const RULES = aCollection('colrule0', 'rules/team');
const REQUESTS = aCollection('colreq00', 'requests/team');

const IN_AN_ENVIRONMENT: VariableCandidate = {
  scope: 'environment',
  envUid: 'envstage',
  envName: 'staging',
  isActive: true,
  isDefault: false,
  variable: TOKEN,
};

const IN_THE_VAULT: VariableCandidate = {
  scope: 'vault',
  kind: 'string',
  secret: { uid: 'sec-token', kind: 'string', name: 'token', value: 'first' },
};

const inACollection = (collection: Collection): VariableCandidate => ({
  scope: 'collection',
  collectionUid: collection.uid,
  collectionName: collection.name,
  variable: TOKEN,
});

/** A reference the resolver found in `candidate`'s place. */
function kept(candidate: VariableCandidate): VariableLookupResult {
  return {
    reference: 'token',
    namespace: null,
    name: 'token',
    active: { value: 'first', scope: candidate.scope, isSensitive: false },
    candidates: [candidate],
    activeEnvName: 'staging',
    defaultEnvName: null,
  };
}

/** A reference nothing defines, bare or locked to a namespace. */
function undefinedYet(namespace: VariableLookupResult['namespace']): VariableLookupResult {
  return {
    reference: namespace === null ? 'token' : `${namespace}.token`,
    namespace,
    name: 'token',
    active: null,
    candidates: [],
    activeEnvName: 'staging',
    defaultEnvName: null,
  };
}

const A_READER = variableOffersOf(A_PERSON_WHO_ONLY_READS);
const AN_OWNER = variableOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

/** Mount a card as on the workbench, or with `offers` null as on a surface that hands it no answers. */
function mount(card: React.ReactNode, offers: VariableOffers | null): void {
  render(<App>{offers === null ? card : <VariableOffersProvider offers={offers}>{card}</VariableOffersProvider>}</App>);
}

function anchor(): HTMLElement {
  const el = document.createElement('span');
  document.body.appendChild(el);
  return el;
}

function mountVariableCard(lookup: VariableLookupResult, offers: VariableOffers | null, collectionId?: string): void {
  h.lookup = lookup;
  mount(
    <VariableHoverPopover
      anchorEl={anchor()}
      reference={lookup.reference}
      collectionId={collectionId}
      onClose={vi.fn()}
    />,
    offers,
  );
}

const root = () => document.querySelector<HTMLElement>('[data-variable-popover-root]');
const typedInto = () => root()?.querySelector<HTMLElement>('[contenteditable="true"]') ?? null;
const shownOnly = () => root()?.querySelector<HTMLTextAreaElement>('textarea[disabled]') ?? null;
const save = () => screen.queryByRole('button', { name: /Save/ });
// The button's name starts with its scope's badge letter.
const addTo = () => screen.queryByRole('button', { name: /Add to:/ });

/** A menu entry's own words: its label without the scope's badge letter before it and the hint after. */
const ownWords = (entry: Element): string =>
  [...(entry.firstElementChild ?? entry).childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? '')
    .join('')
    .trim();

/** The places the open "Add to" menu lists, each read by its label. */
async function placesListed(): Promise<string[]> {
  const trigger = addTo();
  if (trigger === null) throw new Error('no "Add to" on the card');
  fireEvent.click(trigger);
  await screen.findByRole('menu');
  return [...document.querySelectorAll('.ant-dropdown-menu-title-content')].map(ownWords);
}

beforeEach(() => {
  h.lookup = null;
  h.ruleCollections = [RULES];
  h.requestCollections = [REQUESTS];
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe('a kept value on its card', () => {
  it('is shown and not typed over, with no Save, where its place is not held', () => {
    mountVariableCard(kept(IN_AN_ENVIRONMENT), A_READER);

    expect(shownOnly()?.value).toBe('first');
    expect(typedInto()).toBeNull();
    expect(save()).toBeNull();
  });

  it('is typed over and saved where its place is held', () => {
    mountVariableCard(kept(IN_AN_ENVIRONMENT), AN_OWNER);

    expect(typedInto()?.textContent).toBe('first');
    expect(shownOnly()).toBeNull();
    expect(save()).not.toBeNull();
  });

  it('is typed over and saved on a surface that hands the card no answers', () => {
    mountVariableCard(kept(IN_AN_ENVIRONMENT), null);

    expect(typedInto()?.textContent).toBe('first');
    expect(save()).not.toBeNull();
  });

  it("is held by its own collection's tree", () => {
    const offers = variableOffersOf(aPersonWhoHolds(['workspace:read', 'request:update']));

    mountVariableCard(kept(inACollection(REQUESTS)), offers);
    expect(typedInto()?.textContent).toBe('first');
    expect(save()).not.toBeNull();
    cleanup();

    mountVariableCard(kept(inACollection(RULES)), offers);
    expect(shownOnly()?.value).toBe('first');
    expect(save()).toBeNull();
  });

  it('is typed over and saved by a read-only member where it is a Vault secret', () => {
    mountVariableCard(kept(IN_THE_VAULT), A_READER);

    expect(typedInto()?.textContent).toBe('first');
    expect(save()).not.toBeNull();
  });
});

describe('a reference nothing defines', () => {
  it('is added to any place by a person who holds them all', async () => {
    mountVariableCard(undefinedYet(null), AN_OWNER, RULES.uid);

    expect(typedInto()).not.toBeNull();
    expect(save()).not.toBeNull();
    expect(await placesListed()).toEqual(['Environment', 'Collection', 'Workspace', 'Vault']);
  });

  it('is added to the Vault alone by a read-only member', async () => {
    mountVariableCard(undefinedYet(null), A_READER, RULES.uid);

    expect(typedInto()).not.toBeNull();
    expect(save()).not.toBeNull();
    expect(addTo()?.textContent).toContain('Add to: Vault');
    expect(await placesListed()).toEqual(['Vault']);
  });

  it.each(['env', 'collection', 'workspace'] as const)(
    'has no field to type into and no Save where it is locked to %s, not held',
    (namespace) => {
      mountVariableCard(undefinedYet(namespace), A_READER, RULES.uid);

      expect(root()?.textContent).toContain(`{{${namespace}.token}}`);
      expect(typedInto()).toBeNull();
      expect(shownOnly()).not.toBeNull();
      expect(save()).toBeNull();
      expect(addTo()).toBeNull();
    },
  );

  it('is added to the Vault by a read-only member where it is locked to the Vault', () => {
    mountVariableCard(undefinedYet('vault'), A_READER);

    expect(typedInto()).not.toBeNull();
    expect(save()).not.toBeNull();
    expect(root()?.textContent).toContain('Add to: Vault');
  });
});

describe('"Set as new variable"', () => {
  const mountSetAs = (offers: VariableOffers | null) =>
    mount(
      <SetAsVariablePopover
        anchorEl={anchor()}
        initialValue="eyJ.fresh"
        collectionId={REQUESTS.uid}
        onClose={vi.fn()}
      />,
      offers,
    );

  it('lists every place for a person who holds them all', async () => {
    mountSetAs(AN_OWNER);

    expect(root()?.textContent).toContain('Set as new variable');
    expect(await placesListed()).toEqual(['Environment', 'Collection', 'Workspace', 'Vault']);
  });

  it('lists the Vault alone for a read-only member, and still saves', async () => {
    mountSetAs(A_READER);

    expect(save()).not.toBeNull();
    expect(addTo()?.textContent).toContain('Add to: Vault');
    expect(await placesListed()).toEqual(['Vault']);
  });

  it("lists a collection by its own tree's answer", async () => {
    mountSetAs(variableOffersOf(aPersonWhoHolds(['workspace:read', 'rule:update'])));
    expect(await placesListed()).toEqual(['Vault']);
    cleanup();
    document.body.replaceChildren();

    mountSetAs(variableOffersOf(aPersonWhoHolds(['workspace:read', 'request:update'])));
    expect(await placesListed()).toEqual(['Collection', 'Vault']);
  });

  it('lists every place on a surface that hands the card no answers', async () => {
    mountSetAs(null);

    expect(await placesListed()).toEqual(['Environment', 'Collection', 'Workspace', 'Vault']);
  });
});
