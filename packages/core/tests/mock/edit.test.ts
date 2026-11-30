import { describe, expect, it } from 'vitest';
import { addAnswer, moveAnswer, patchAnswer, patchRoute, removeAnswer } from '../../src/mock';
import type { MockAnswer } from '../../src/types';
import { makeAnswer, makeListRoute, makeRoute } from './fixtures';

const first = makeAnswer({ uid: 'answer01', name: 'Archived' });
const second = makeAnswer({ uid: 'answer02', name: 'On a plan' });
const third = makeAnswer({ uid: 'answer03', name: 'Otherwise' });
const scripted: MockAnswer = { uid: 'answerjs', kind: 'script' };
const route = makeRoute({ answers: [first, second, third] });

const uids = (answers: readonly MockAnswer[]): string[] => answers.map((answer) => answer.uid);

describe('patchRoute', () => {
  it('sets a field and leaves the route it was given as it was', () => {
    const patched = patchRoute(route, { method: 'POST', path: '/notes' });
    expect(patched).toEqual({ ...route, method: 'POST', path: '/notes' });
    expect(route.method).toBe('GET');
  });

  it("sets a list's seed rows", () => {
    const list = makeListRoute();
    expect(patchRoute(list, { seedRows: '[]' })).toEqual({ ...list, seedRows: '[]' });
  });
});

describe('addAnswer', () => {
  it('adds last, or before the answer named', () => {
    const added = makeAnswer({ uid: 'answer04', name: 'Not found', status: 404 });
    expect(uids(addAnswer(route, added).answers)).toEqual(['answer01', 'answer02', 'answer03', 'answer04']);
    expect(uids(addAnswer(route, added, 'answer01').answers)).toEqual(['answer04', 'answer01', 'answer02', 'answer03']);
    expect(uids(addAnswer(route, added, 'answer99').answers)).toEqual(['answer01', 'answer02', 'answer03', 'answer04']);
  });
});

describe('removeAnswer', () => {
  it('removes by uid and keeps the rest in order', () => {
    expect(uids(removeAnswer(route, 'answer02').answers)).toEqual(['answer01', 'answer03']);
    expect(removeAnswer(route, 'answer99').answers).toEqual(route.answers);
  });
});

describe('moveAnswer', () => {
  it('moves before the answer named, or last', () => {
    expect(uids(moveAnswer(route, 'answer03', 'answer01').answers)).toEqual(['answer03', 'answer01', 'answer02']);
    expect(uids(moveAnswer(route, 'answer01', 'answer03').answers)).toEqual(['answer02', 'answer01', 'answer03']);
    expect(uids(moveAnswer(route, 'answer01').answers)).toEqual(['answer02', 'answer03', 'answer01']);
  });

  it('returns the route as it was for an answer it does not hold, or one moved before itself', () => {
    expect(moveAnswer(route, 'answer99', 'answer01')).toBe(route);
    expect(moveAnswer(route, 'answer02', 'answer02')).toBe(route);
  });
});

describe('patchAnswer', () => {
  it('sets fields of one answer and keeps the others the same objects', () => {
    const patched = patchAnswer(route, 'answer02', { status: 204, body: '' });
    expect(patched.answers[1]).toEqual({ ...second, status: 204, body: '' });
    expect(patched.answers[0]).toBe(first);
    expect(patched.answers[2]).toBe(third);
    expect(second.status).toBe(200);
  });

  it('never changes an answer of an unknown kind, and moves and removes it like any other', () => {
    const withScript = makeRoute({ answers: [scripted, third] });
    expect(patchAnswer(withScript, 'answerjs', { status: 500 }).answers[0]).toBe(scripted);
    expect(uids(moveAnswer(withScript, 'answerjs').answers)).toEqual(['answer03', 'answerjs']);
    expect(uids(removeAnswer(withScript, 'answerjs').answers)).toEqual(['answer03']);
  });
});
