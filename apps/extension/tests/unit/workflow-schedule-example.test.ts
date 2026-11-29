/**
 * The example under the schedule list's fields (the workflow runs plan,
 * Decisions log, S43): one run at 10:00:00 and the three ways to the next
 * one, the kind in force lit, the workflow's own values where it has them.
 */

import {
  type ScheduleExampleToken,
  scheduleExampleOf,
} from '@openheaders/ui/workbench/components/live/schedule-example';
import { describe, expect, it } from 'vitest';

const TODAY = new Date(2026, 10, 29, 15, 30);
const ELEVEN_TODAY = new Date(2026, 10, 29, 11).getTime();

function textOf(example: ReturnType<typeof scheduleExampleOf>, id: ScheduleExampleToken): string | undefined {
  for (const line of example.lines) {
    if (line.opener !== undefined && typeof line.opener !== 'string' && line.opener.id === id) return line.opener.text;
    const token = line.tokens.find((each) => each.id === id);
    if (token !== undefined) return token.text;
  }
  return undefined;
}

describe('scheduleExampleOf', () => {
  it('is one run and six rows whatever the kind: the run, the interval, the two captures, the expiry, the lead', () => {
    const example = scheduleExampleOf({ kind: 'interval', seconds: 300 }, TODAY);

    expect(example.lines.map((line) => (typeof line.opener === 'string' ? line.opener : line.opener?.text))).toEqual([
      'RUN',
      'EVERY',
      'IN',
      'AT',
      'EXPIRES',
      'LEAD',
    ]);
    expect(textOf(example, 'runAt')).toBe('10:00:00');
    expect(textOf(example, 'expiresAt')).toBe('11:00:00');
  });

  it('a fixed interval lights its row with the workflow’s own length; the expiry rows keep the example’s', () => {
    const example = scheduleExampleOf({ kind: 'interval', seconds: 3_600 }, TODAY);

    expect([...example.lit]).toEqual(['every', 'everySpan', 'everyNext']);
    expect(textOf(example, 'everySpan')).toBe('1 h');
    expect(textOf(example, 'everyNext')).toBe('next run 11:00:00');
    expect(textOf(example, 'inValue')).toBe('login.expires_in: 3600');
    expect(textOf(example, 'atValue')).toBe(`login.exp: ${ELEVEN_TODAY}`);
    expect(textOf(example, 'leadSpan')).toBe('30 s before');
    expect(example.timeline).toEqual({ run: 'run 10:00:00', next: 'next run 11:00:00' });
  });

  it('a day’s interval comes round to the same hour', () => {
    const example = scheduleExampleOf({ kind: 'interval', seconds: 86_400 }, TODAY);

    expect(textOf(example, 'everyNext')).toBe('next run 10:00:00');
  });

  it('an expiry in seconds lights the capture it reads, by the workflow’s name for it, the expiry and the lead', () => {
    const example = scheduleExampleOf(
      { kind: 'expires-in', stepId: 'login', captureName: 'ttl', leadSeconds: 90 },
      TODAY,
    );

    expect([...example.lit]).toEqual(['in', 'inValue', 'expires', 'expiresAt', 'lead', 'leadSpan', 'leadNext']);
    expect(textOf(example, 'inValue')).toBe('login.ttl: 3600');
    expect(textOf(example, 'atValue')).toBe(`login.exp: ${ELEVEN_TODAY}`);
    expect(textOf(example, 'leadSpan')).toBe('90 s before');
    expect(textOf(example, 'leadNext')).toBe('next run 10:58:30');
    expect(textOf(example, 'everySpan')).toBe('5 min');
    expect(example.timeline).toEqual({
      run: 'run 10:00:00',
      next: 'next run 10:58:30',
      expiry: { expires: 'expires 11:00:00', lead: '90 s' },
    });
  });

  it('an expiry at a moment lights the moment — eleven of the day it is read on, in epoch milliseconds', () => {
    const example = scheduleExampleOf(
      { kind: 'expires-at', stepId: 'login', captureName: 'exp_ms', leadSeconds: 30 },
      TODAY,
    );

    expect([...example.lit]).toEqual(['at', 'atValue', 'expires', 'expiresAt', 'lead', 'leadSpan', 'leadNext']);
    expect(textOf(example, 'atValue')).toBe(`login.exp_ms: ${ELEVEN_TODAY}`);
    expect(textOf(example, 'inValue')).toBe('login.expires_in: 3600');
    expect(textOf(example, 'leadNext')).toBe('next run 10:59:30');
  });

  it('an expiry with no capture picked yet reads the example’s', () => {
    const example = scheduleExampleOf({ kind: 'expires-in', stepId: '', captureName: '', leadSeconds: 30 }, TODAY);

    expect(textOf(example, 'inValue')).toBe('login.expires_in: 3600');
  });

  it('a lead longer than the capture’s hour runs no earlier than the run itself, as the scheduler holds it', () => {
    const example = scheduleExampleOf(
      { kind: 'expires-in', stepId: 'login', captureName: 'ttl', leadSeconds: 7_200 },
      TODAY,
    );

    expect(textOf(example, 'leadNext')).toBe('next run 10:00:00');
    expect(example.timeline.next).toBe('next run 10:00:00');
  });
});
