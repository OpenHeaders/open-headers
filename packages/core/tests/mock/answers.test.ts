/**
 * Answer order: the stored order, the first whose "when" holds; an
 * answer with no "when" always holds, wherever it is stored.
 */

import { describe, expect, it } from 'vitest';
import { neverGivenAnswerUids, selectAnswer, whenHolds } from '../../src/mock';
import type { MockAnswer, MockWhenRow } from '../../src/types';
import { makeAnswer, makeCall } from './fixtures';

const call = makeCall({
  query: [{ key: 'archived', value: 'true' }],
  headers: [{ key: 'X-Plan', value: 'pro' }],
  body: '{"title":"Buy milk"}',
});

const archived: MockWhenRow = { kind: 'equals', uid: 'when0001', of: 'query.archived', value: 'true' };
const hasPlan: MockWhenRow = { kind: 'exists', uid: 'when0002', of: 'headers.x-plan' };
const numericId: MockWhenRow = { kind: 'matches', uid: 'when0003', of: 'path.id', pattern: '^\\d+$' };

describe('whenHolds', () => {
  it('holds with no rows', () => {
    expect(whenHolds([], call)).toBe(true);
  });

  it('holds when every row holds, and not when one does not', () => {
    expect(whenHolds([archived, hasPlan, numericId], call)).toBe(true);
    expect(whenHolds([archived, { ...archived, uid: 'when0004', value: 'false' }], call)).toBe(false);
  });

  it('holds equals to the letter', () => {
    expect(whenHolds([{ ...archived, value: 'True' }], call)).toBe(false);
    expect(whenHolds([{ ...archived, value: 'true ' }], call)).toBe(false);
  });

  it('holds matches where the pattern finds the value, and never on a pattern that does not compile', () => {
    expect(whenHolds([{ ...numericId, of: 'body.title', pattern: 'milk' }], call)).toBe(true);
    expect(whenHolds([{ ...numericId, of: 'body.title', pattern: '^milk' }], call)).toBe(false);
    expect(whenHolds([{ ...numericId, pattern: '(' }], call)).toBe(false);
  });

  it('holds no row over a value the call does not carry', () => {
    expect(whenHolds([{ kind: 'exists', uid: 'when0005', of: 'headers.authorization' }], call)).toBe(false);
    expect(whenHolds([{ kind: 'equals', uid: 'when0006', of: 'query.page', value: '' }], call)).toBe(false);
    expect(whenHolds([{ kind: 'matches', uid: 'when0007', of: 'body.missing', pattern: '.*' }], call)).toBe(false);
  });

  it('holds exists over a value the call carries empty', () => {
    const empty = makeCall({ query: [{ key: 'archived', value: '' }] });
    expect(whenHolds([{ kind: 'exists', uid: 'when0008', of: 'query.archived' }], empty)).toBe(true);
    expect(whenHolds([{ kind: 'equals', uid: 'when0009', of: 'query.archived', value: '' }], empty)).toBe(true);
  });

  it('holds no row whose of names no member, and no row of an unknown kind', () => {
    expect(whenHolds([{ kind: 'exists', uid: 'when0010', of: 'cookies.sid' }], call)).toBe(false);
    expect(whenHolds([{ uid: 'when0011', kind: 'contains' }], call)).toBe(false);
  });
});

describe('selectAnswer', () => {
  const whenArchived = makeAnswer({ uid: 'answer01', name: 'Archived', when: [archived] });
  const whenPlan = makeAnswer({ uid: 'answer02', name: 'On a plan', when: [hasPlan] });
  const otherwise = makeAnswer({ uid: 'answer03', name: 'Otherwise' });

  it('gives the first answer in stored order whose when holds', () => {
    expect(selectAnswer([whenArchived, whenPlan, otherwise], call)?.uid).toBe('answer01');
    expect(selectAnswer([whenPlan, whenArchived, otherwise], call)?.uid).toBe('answer02');
  });

  it('gives the answer with no when where no other holds', () => {
    expect(selectAnswer([whenArchived, whenPlan, otherwise], makeCall())?.uid).toBe('answer03');
  });

  it('gives an answer with no when wherever it is stored — an answer after it is never given', () => {
    expect(selectAnswer([otherwise, whenArchived], call)?.uid).toBe('answer03');
  });

  it('gives nothing where no answer holds, and from no answers', () => {
    expect(selectAnswer([whenArchived, whenPlan], makeCall())).toBeNull();
    expect(selectAnswer([], call)).toBeNull();
  });

  it('passes by an answer of an unknown kind', () => {
    const scripted: MockAnswer = { uid: 'answerjs', kind: 'script' };
    expect(selectAnswer([scripted, otherwise], call)?.uid).toBe('answer03');
    expect(selectAnswer([scripted], call)).toBeNull();
  });
});

describe('neverGivenAnswerUids', () => {
  const whenArchived = makeAnswer({ uid: 'answer01', name: 'Archived', when: [archived] });
  const otherwise = makeAnswer({ uid: 'answer03', name: 'Otherwise' });
  const late = makeAnswer({ uid: 'answer04', name: 'On a plan', when: [hasPlan] });
  const scripted: MockAnswer = { uid: 'answerjs', kind: 'script' };

  it('names every answer stored after one with no when', () => {
    expect([...neverGivenAnswerUids([whenArchived, otherwise, late, scripted])]).toEqual(['answer04', 'answerjs']);
  });

  it('names none where the answer with no when is last, or where every answer has a when', () => {
    expect(neverGivenAnswerUids([whenArchived, otherwise]).size).toBe(0);
    expect(neverGivenAnswerUids([whenArchived, late]).size).toBe(0);
  });

  it('does not count an answer of an unknown kind as one that always holds', () => {
    expect(neverGivenAnswerUids([scripted, whenArchived]).size).toBe(0);
  });
});
