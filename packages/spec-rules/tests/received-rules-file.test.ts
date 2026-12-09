/**
 * How a check stood to the workspace's rules file, read as a stranger's
 * text: a value of another shape is no standing, a refusal's reason is
 * one of the closed list, and what it is about is cut and made plain
 * before a page holds it.
 */

import { describe, expect, it } from 'vitest';
import { MAX_RECEIVED_REFUSALS, MAX_REFUSAL_ABOUT_LENGTH, readRulesFileStanding } from '../src/received-rules-file';
import type { RulesFileRefusal } from '../src/rules-file-refusal';

const refusal: RulesFileRefusal = { reason: 'unknown-function', about: 'checkOwner', line: 9 };

describe('readRulesFileStanding', () => {
  it('reads that no rules file was given, and that one was read', () => {
    expect(readRulesFileStanding({ kind: 'none' })).toEqual({ kind: 'none' });
    expect(readRulesFileStanding({ kind: 'read' })).toEqual({ kind: 'read' });
  });

  it('reads a refused file with its refusals, a refusal of the whole text among them', () => {
    const whole: RulesFileRefusal = { reason: 'too-large', about: null, line: null };
    expect(readRulesFileStanding({ kind: 'refused', refusals: [whole, refusal] })).toEqual({
      kind: 'refused',
      refusals: [whole, refusal],
    });
  });

  it.each([
    ['nothing', undefined],
    ['a word', 'read'],
    ['a standing of its own', { kind: 'trusted' }],
    ['a refused file with no refusals said', { kind: 'refused' }],
    ['refusals that are no list', { kind: 'refused', refusals: { length: 1 } }],
    ['a reason that is none of the list', { kind: 'refused', refusals: [{ ...refusal, reason: 'because' }] }],
    ['a line before the text', { kind: 'refused', refusals: [{ ...refusal, line: -1 }] }],
    ['a line that is no whole number', { kind: 'refused', refusals: [{ ...refusal, line: 2.5 }] }],
    ['what it is about as no text', { kind: 'refused', refusals: [{ ...refusal, about: ['checkOwner'] }] }],
  ])('takes %s for no standing', (_name, data) => {
    expect(readRulesFileStanding(data)).toBeNull();
  });

  it('keeps only what a refusal is made of', () => {
    const read = readRulesFileStanding({
      kind: 'refused',
      refusals: [{ ...refusal, html: '<img src=x>' }],
      note: 'trust me',
    });
    expect(read).toEqual({ kind: 'refused', refusals: [refusal] });
  });

  it('cuts what a refusal is about to its bound and drops control characters', () => {
    const read = readRulesFileStanding({
      kind: 'refused',
      refusals: [{ reason: 'unknown-key', about: `::add-mask::\u001b[2J${'k'.repeat(5000)}`, line: 3 }],
    });
    if (read?.kind !== 'refused') throw new Error('no refused standing read');
    const about = read.refusals[0].about ?? '';
    expect(about.startsWith('::add-mask::[2Jkkk')).toBe(true);
    expect(about.length).toBeLessThanOrEqual(MAX_REFUSAL_ABOUT_LENGTH);
  });

  it('keeps the first refusals a page holds', () => {
    const many = Array.from({ length: MAX_RECEIVED_REFUSALS + 25 }, (_, line) => ({ ...refusal, line }));
    const read = readRulesFileStanding({ kind: 'refused', refusals: many });
    if (read?.kind !== 'refused') throw new Error('no refused standing read');
    expect(read.refusals).toHaveLength(MAX_RECEIVED_REFUSALS);
    expect(read.refusals.at(-1)?.line).toBe(MAX_RECEIVED_REFUSALS - 1);
  });
});
