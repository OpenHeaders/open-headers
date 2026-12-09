import { describe, expect, it } from 'vitest';
import {
  InMemoryDocumentStore,
  type MutatorContext,
  removeSpecRules,
  SPEC_RULES_ENTITY_TYPE,
  SPEC_RULES_ID,
  SPEC_RULES_MUTATOR_VERSION,
  SPEC_RULES_TEXT_PATH,
  setSpecRulesText,
} from '../../../../src/sync';
import { deriveSideEffectsForEnvelope } from '../../../../src/sync/mutators/derive-side-effects';
import { projectSpecRules, seedSpecRules } from '../../../../src/sync-builders/projections/spec-rules-projection';

let hlcMs = 1_000;
const nextHlcMs = (): number => {
  hlcMs += 1_000;
  return hlcMs;
};
const ctx = (overrides: Partial<MutatorContext> = {}): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs: nextHlcMs(), logical: 0, nodeId: 'node-x' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
  ...overrides,
});

const HOUSE_RULES = 'rules:\n  house-owner: # every operation names its owner\n    given: $.paths[*][*]\n';
const NEWER_RULES = `${HOUSE_RULES}  house-tag: off\n`;

/** A store that knows the kind as the engine registers it: one a workspace, there before any create. */
const store = (): InMemoryDocumentStore =>
  new InMemoryDocumentStore(new Map([[SPEC_RULES_ENTITY_TYPE, { setPaths: [], observableWithoutCreate: true }]]));

function project(from: InMemoryDocumentStore) {
  const materialized = from.materializeOne(SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID);
  return materialized === null ? null : projectSpecRules(materialized);
}

describe('setSpecRulesText', () => {
  it('writes the whole text as one field of the singleton, with no side effect', () => {
    const intent = setSpecRulesText(ctx(), { text: HOUSE_RULES });
    expect(intent.batch.mutations).toHaveLength(1);
    const envelope = intent.batch.mutations[0];
    expect(envelope.mutatorVersion).toBe(SPEC_RULES_MUTATOR_VERSION);
    expect(envelope.body).toEqual({
      kind: 'setField',
      type: SPEC_RULES_ENTITY_TYPE,
      id: SPEC_RULES_ID,
      path: SPEC_RULES_TEXT_PATH,
      value: HOUSE_RULES,
    });
    expect(intent.sideEffects).toEqual([]);
    expect(deriveSideEffectsForEnvelope(envelope)).toEqual([]);
  });
});

describe('removeSpecRules', () => {
  it('unsets the text', () => {
    const intent = removeSpecRules(ctx());
    expect(intent.batch.mutations).toHaveLength(1);
    expect(intent.batch.mutations[0].body).toEqual({
      kind: 'unsetField',
      type: SPEC_RULES_ENTITY_TYPE,
      id: SPEC_RULES_ID,
      path: SPEC_RULES_TEXT_PATH,
    });
    expect(intent.sideEffects).toEqual([]);
  });
});

describe("a workspace's rules file in the engine", () => {
  it('is none before any write', () => {
    expect(project(store())).toBeNull();
  });

  it('is the text a first save wrote, with no create before it', () => {
    const engine = store();
    for (const envelope of setSpecRulesText(ctx(), { text: HOUSE_RULES }).batch.mutations) engine.apply(envelope);
    expect(project(engine)).toEqual({ text: HOUSE_RULES });
  });

  it('is the seeded text, and a later save replaces it whole', () => {
    const engine = store();
    for (const envelope of seedSpecRules({ text: HOUSE_RULES }, ctx()).mutations) engine.apply(envelope);
    expect(project(engine)).toEqual({ text: HOUSE_RULES });
    for (const envelope of setSpecRulesText(ctx(), { text: NEWER_RULES }).batch.mutations) engine.apply(envelope);
    expect(project(engine)).toEqual({ text: NEWER_RULES });
  });

  it('of two saves is the later one entire, in whichever order they arrive', () => {
    const earlier = setSpecRulesText(ctx(), { text: HOUSE_RULES }).batch.mutations;
    const later = setSpecRulesText(ctx(), { text: NEWER_RULES }).batch.mutations;
    for (const order of [
      [...earlier, ...later],
      [...later, ...earlier],
    ]) {
      const engine = store();
      for (const envelope of order) engine.apply(envelope);
      expect(project(engine)).toEqual({ text: NEWER_RULES });
    }
  });

  it('is none after a removal, and back with the save that follows it', () => {
    const engine = store();
    for (const envelope of setSpecRulesText(ctx(), { text: HOUSE_RULES }).batch.mutations) engine.apply(envelope);
    for (const envelope of removeSpecRules(ctx()).batch.mutations) engine.apply(envelope);
    expect(project(engine)).toBeNull();
    for (const envelope of setSpecRulesText(ctx(), { text: NEWER_RULES }).batch.mutations) engine.apply(envelope);
    expect(project(engine)).toEqual({ text: NEWER_RULES });
  });

  it('keeps an empty text as a rules file that says nothing — not as none', () => {
    const engine = store();
    for (const envelope of setSpecRulesText(ctx(), { text: '' }).batch.mutations) engine.apply(envelope);
    expect(project(engine)).toEqual({ text: '' });
  });

  it('reads a text longer than this build keeps as that text', () => {
    const engine = store();
    const long = '#'.repeat(200_001);
    for (const envelope of setSpecRulesText(ctx(), { text: long }).batch.mutations) engine.apply(envelope);
    expect(project(engine)?.text).toHaveLength(200_001);
  });

  it('is none for a record of another kind', () => {
    expect(
      projectSpecRules({ type: 'spec', id: SPEC_RULES_ID, data: { text: HOUSE_RULES }, fieldOrigins: {} }),
    ).toBeNull();
  });
});
