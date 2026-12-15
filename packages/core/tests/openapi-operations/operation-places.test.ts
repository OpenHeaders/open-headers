/**
 * The operations a path item of an OpenAPI document writes, by the
 * version its text declares: a 2.0 text one under each of seven verbs;
 * every 3.x text under `trace` too; a 3.2
 * text under `query` too, and under each method of
 * `additionalOperations` the path item has no verb for. A verb's
 * operation is sent with the verb in capitals, any other with its key
 * as written. A text that declares no version is read by the newest
 * rule.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_OPERATION_RULE,
  openApiOperationPlaces,
  openApiOperationRule,
  openApiOperationStep,
} from '../../src/openapi-operations';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

describe('how a path item writes its operations, by version', () => {
  it('has the eight verbs and no other methods from 3.0 to 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null)]) {
      const rule = openApiOperationRule(version);
      expect(rule.verbs).toEqual(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']);
      expect(rule.additional).toBe(false);
    }
  });

  it('has seven verbs, `trace` not among them, before 3.0', () => {
    const rule = openApiOperationRule(v(2, 0));
    expect(rule.verbs).toEqual(['get', 'put', 'post', 'delete', 'options', 'head', 'patch']);
    expect(rule.additional).toBe(false);
    expect(openApiOperationStep(rule, ['trace'])).toBeNull();
    expect(openApiOperationPlaces(rule, ['get', 'trace', 'parameters'], [])).toEqual([
      { names: ['get'], method: 'GET' },
    ]);
  });

  it('has `query` and the other methods from 3.2 on', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      const rule = openApiOperationRule(version);
      expect(rule.verbs).toContain('query');
      expect(rule.additional).toBe(true);
    }
  });

  it('reads a text that declares no version by the newest rule', () => {
    expect(openApiOperationRule(null)).toBe(OPENAPI_NEWEST_OPERATION_RULE);
  });
});

describe('the operation the names after a path item lead to', () => {
  const rule32 = openApiOperationRule(v(3, 2));
  const rule31 = openApiOperationRule(v(3, 1));

  it('is a verb’s, sent with the verb in capitals', () => {
    expect(openApiOperationStep(rule31, ['get', 'responses'])).toEqual({ names: ['get'], method: 'GET' });
    expect(openApiOperationStep(rule32, ['query'])).toEqual({ names: ['query'], method: 'QUERY' });
  });

  it('is another method’s under additionalOperations, sent as its key is written', () => {
    expect(openApiOperationStep(rule32, ['additionalOperations', 'COPY'])).toEqual({
      names: ['additionalOperations', 'COPY'],
      method: 'COPY',
    });
    expect(openApiOperationStep(rule32, ['additionalOperations', 'Copy'])?.method).toBe('Copy');
  });

  it('is none for a method the path item has a verb for, in any capitals', () => {
    expect(openApiOperationStep(rule32, ['additionalOperations', 'POST'])).toBeNull();
    expect(openApiOperationStep(rule32, ['additionalOperations', 'query'])).toBeNull();
  });

  it('is none for the map itself, for any other key, and for no name', () => {
    expect(openApiOperationStep(rule32, ['additionalOperations'])).toBeNull();
    expect(openApiOperationStep(rule32, ['parameters', '0'])).toBeNull();
    expect(openApiOperationStep(rule32, [])).toBeNull();
  });

  it('is none before 3.2 for `query` and for additionalOperations', () => {
    expect(openApiOperationStep(rule31, ['query'])).toBeNull();
    expect(openApiOperationStep(rule31, ['additionalOperations', 'COPY'])).toBeNull();
  });
});

describe('the operations a path item writes', () => {
  const written = ['summary', 'post', 'additionalOperations', 'parameters', 'query', 'get'];
  const others = ['COPY', 'POST', 'PURGE'];

  it('are listed in the order the path item writes them, the other methods where their map stands', () => {
    const places = openApiOperationPlaces(openApiOperationRule(v(3, 2)), written, others);
    expect(places.map((place) => place.method)).toEqual(['POST', 'COPY', 'PURGE', 'QUERY', 'GET']);
    expect(places[1].names).toEqual(['additionalOperations', 'COPY']);
  });

  it('are the verbs’ alone before 3.2', () => {
    const places = openApiOperationPlaces(openApiOperationRule(v(3, 1)), written, others);
    expect(places.map((place) => place.method)).toEqual(['POST', 'GET']);
  });
});
