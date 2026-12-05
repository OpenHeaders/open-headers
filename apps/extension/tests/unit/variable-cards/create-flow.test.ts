/**
 * The "Add to" of a variable card, by the places the person may write
 * to — `buildCreateOptions`, `resolveCreateFlow`, `createPlacesHeldOf`.
 *
 * Pins:
 *   - a place not held is absent from "Add to"; the Vault is always
 *     there, and is what Save commits to where nothing else is held;
 *   - a reference locked to a place not held has nothing to add and says
 *     why by `not-held`; one locked to the Vault is never so;
 *   - where every place is held the flow is what it was: every place
 *     listed, a locked scope fixed, a reserved namespace with none;
 *   - a collection's place is held by the tree the collection is in, and
 *     by none where the card stands in no collection.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import {
  buildCreateOptions,
  type CreatePlacesHeld,
  type CreateScope,
  createPlacesHeldOf,
  resolveCreateFlow,
} from '@openheaders/ui/workbench/components/template-input/variable-popover-create-flow';
import { EVERY_VARIABLE_OFFER, variableOffersOf } from '@openheaders/ui/workbench/offers/variable-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';

const t: Translate = (key) => key;

const EVERY_PLACE: CreatePlacesHeld = { environment: true, collection: true, workspace: true };
const NO_PLACE: CreatePlacesHeld = { environment: false, collection: false, workspace: false };

/** The scopes "Add to" lists for a bare reference in a collection, with an active environment. */
const listed = (held: CreatePlacesHeld): CreateScope[] =>
  buildCreateOptions(null, true, true, held, t).map((option) => option.key);

const flowOf = (namespaceScope: CreateScope | null, held: CreatePlacesHeld) =>
  resolveCreateFlow(namespaceScope, null, buildCreateOptions(null, true, true, held, t), held);

describe('the places "Add to" lists', () => {
  it('are all four where every place is held', () => {
    expect(listed(EVERY_PLACE)).toEqual(['environment', 'collection', 'workspace', 'vault']);
  });

  it('are the Vault alone where none is held', () => {
    expect(listed(NO_PLACE)).toEqual(['vault']);
  });

  it.each([
    ['environment', ['collection', 'workspace', 'vault']],
    ['collection', ['environment', 'workspace', 'vault']],
    ['workspace', ['environment', 'collection', 'vault']],
  ] as const)('lose %s alone where it is not held', (place, rest) => {
    expect(listed({ ...EVERY_PLACE, [place]: false })).toEqual(rest);
  });

  it('keep an environment with none active listed and not pickable, as before', () => {
    const environment = buildCreateOptions(null, false, true, EVERY_PLACE, t).find((o) => o.key === 'environment');

    expect(environment?.disabled).toBe(true);
  });

  it('are none for a reserved namespace, held or not', () => {
    expect(buildCreateOptions('dynamic', true, true, EVERY_PLACE, t)).toEqual([]);
    expect(buildCreateOptions('dynamic', true, true, NO_PLACE, t)).toEqual([]);
  });
});

describe('what Save commits to', () => {
  it('is the workspace for a bare reference where it is held', () => {
    expect(flowOf(null, EVERY_PLACE)).toMatchObject({ picker: 'dropdown', scope: 'workspace', unavailable: null });
  });

  it('is the Vault for a bare reference where nothing else is held', () => {
    expect(flowOf(null, NO_PLACE)).toMatchObject({ picker: 'dropdown', scope: 'vault', unavailable: null });
  });

  it.each(['environment', 'collection', 'workspace'] as const)(
    'is nothing for a reference locked to %s where it is not held',
    (place) => {
      expect(flowOf(place, { ...EVERY_PLACE, [place]: false })).toEqual({
        picker: 'none',
        scope: null,
        fixedScope: null,
        unavailable: 'not-held',
      });
    },
  );

  it.each(['environment', 'collection', 'workspace'] as const)(
    'is %s for a reference locked to it and held',
    (place) => {
      expect(flowOf(place, EVERY_PLACE)).toEqual({
        picker: 'fixed',
        scope: place,
        fixedScope: place,
        unavailable: null,
      });
    },
  );

  it('is the Vault for a reference locked to it, whatever is held', () => {
    expect(flowOf('vault', NO_PLACE)).toEqual({
      picker: 'fixed',
      scope: 'vault',
      fixedScope: 'vault',
      unavailable: null,
    });
  });

  it('still says a held environment has none active', () => {
    const options = buildCreateOptions('env', false, true, EVERY_PLACE, t);

    expect(resolveCreateFlow('environment', null, options, EVERY_PLACE)).toEqual({
      picker: 'fixed',
      scope: null,
      fixedScope: 'environment',
      unavailable: 'no-active-env',
    });
  });
});

describe('the places held, from the answers of the shell', () => {
  it('are every place on a surface handed no answers, in a collection of any tree', () => {
    expect(createPlacesHeldOf(EVERY_VARIABLE_OFFER, 'request')).toEqual(EVERY_PLACE);
  });

  it('are none for a read-only member', () => {
    expect(createPlacesHeldOf(variableOffersOf(A_PERSON_WHO_ONLY_READS), 'rule')).toEqual(NO_PLACE);
  });

  it("hold a collection by its own tree's answer", () => {
    const offers = variableOffersOf(aPersonWhoHolds(['workspace:read', 'request:update']));

    expect(createPlacesHeldOf(offers, 'request').collection).toBe(true);
    expect(createPlacesHeldOf(offers, 'rule').collection).toBe(false);
    expect(createPlacesHeldOf(offers, 'template').collection).toBe(false);
  });

  it('hold no collection where the card stands in none', () => {
    expect(createPlacesHeldOf(EVERY_VARIABLE_OFFER, null).collection).toBe(false);
  });
});
