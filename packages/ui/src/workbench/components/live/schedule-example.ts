/**
 * The example under the schedule list's fields (the workflow runs plan,
 * Decisions log, S43): one run at 10:00:00 and the three ways a schedule
 * reaches the next one — a fixed interval, a capture read as seconds from
 * the run, a capture read as a moment — with the slice of the kind in
 * force lit, as an `(i)` popover lights its own.
 *
 * The interval, the capture's name and the lead are the workflow's where
 * its schedule holds them, and an example's otherwise. The math is the
 * scheduler's (`computeNextFireAt`): a run and an interval; an expiry
 * less the lead, never before the run. The card's tokens ride raw.
 */

import type { RefreshPolicy } from '@openheaders/core/types';
import { formatDurationMs } from '@openheaders/ui/shared/combo-knob';
import type { ExampleCardLine } from '@openheaders/ui/shared/info-popover';

export type ScheduledPolicy = Exclude<RefreshPolicy, { kind: 'manual' }>;

export type ScheduleExampleToken =
  | 'runAt'
  | 'every'
  | 'everySpan'
  | 'everyNext'
  | 'in'
  | 'inValue'
  | 'at'
  | 'atValue'
  | 'expires'
  | 'expiresAt'
  | 'lead'
  | 'leadSpan'
  | 'leadNext';

/** What the marks on the example's line of time say — the card's own words, raw as its tokens are. */
export interface ScheduleExampleTimeline {
  run: string;
  next: string;
  /** An expiry's two more: when the captured value says it expires, and the lead before it. */
  expiry?: { expires: string; lead: string };
}

export interface ScheduleExample {
  lines: ExampleCardLine<ScheduleExampleToken>[];
  lit: ReadonlySet<ScheduleExampleToken>;
  timeline: ScheduleExampleTimeline;
}

const DAY_SECONDS = 86_400;
const RUN_AT_SECONDS = 10 * 3_600;
/** What the example's capture holds: an hour, as an OAuth `expires_in` often does. */
const EXAMPLE_EXPIRES_IN_SECONDS = 3_600;
const EXAMPLE_INTERVAL_SECONDS = 300;
const EXAMPLE_LEAD_SECONDS = 30;
const EXAMPLE_IN_CAPTURE = 'login.expires_in';
const EXAMPLE_AT_CAPTURE = 'login.exp';

const LIT: Record<ScheduledPolicy['kind'], readonly ScheduleExampleToken[]> = {
  interval: ['every', 'everySpan', 'everyNext'],
  'expires-in': ['in', 'inValue', 'expires', 'expiresAt', 'lead', 'leadSpan', 'leadNext'],
  'expires-at': ['at', 'atValue', 'expires', 'expiresAt', 'lead', 'leadSpan', 'leadNext'],
};

const twoDigits = (n: number) => String(n).padStart(2, '0');

/** A second of the example's day as a clock reads it. */
function clock(secondOfDay: number): string {
  const s = ((secondOfDay % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS;
  return `${twoDigits(Math.floor(s / 3_600))}:${twoDigits(Math.floor((s % 3_600) / 60))}:${twoDigits(s % 60)}`;
}

/** The capture a policy names, as the capture picker says it — `null` while none is picked. */
function pickedCapture(policy: ScheduledPolicy, kind: 'expires-in' | 'expires-at'): string | null {
  if (policy.kind !== kind || policy.stepId === '' || policy.captureName === '') return null;
  return `${policy.stepId}.${policy.captureName}`;
}

/** The example for a schedule, on the day of `today` — the moment a capture holds is 11:00:00 of that day. */
export function scheduleExampleOf(policy: ScheduledPolicy, today: Date): ScheduleExample {
  const intervalSeconds = policy.kind === 'interval' ? policy.seconds : EXAMPLE_INTERVAL_SECONDS;
  const leadSeconds = policy.kind === 'interval' ? EXAMPLE_LEAD_SECONDS : policy.leadSeconds;
  const expiresAtSeconds = RUN_AT_SECONDS + EXAMPLE_EXPIRES_IN_SECONDS;
  const expiresAtMs = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 11).getTime();

  const runAt = clock(RUN_AT_SECONDS);
  const everySpan = formatDurationMs(intervalSeconds * 1_000);
  const everyNext = `next run ${clock(RUN_AT_SECONDS + intervalSeconds)}`;
  const expires = clock(expiresAtSeconds);
  const leadSpan = `${leadSeconds} s`;
  const leadNext = `next run ${clock(Math.max(RUN_AT_SECONDS, expiresAtSeconds - leadSeconds))}`;

  const lines: ExampleCardLine<ScheduleExampleToken>[] = [
    { opener: 'RUN', tokens: [{ id: 'runAt', text: runAt }] },
    {
      opener: { id: 'every', text: 'EVERY' },
      tokens: [
        { id: 'everySpan', text: everySpan },
        { id: 'everyNext', text: everyNext },
      ],
    },
    {
      opener: { id: 'in', text: 'IN' },
      tokens: [
        {
          id: 'inValue',
          text: `${pickedCapture(policy, 'expires-in') ?? EXAMPLE_IN_CAPTURE}: ${EXAMPLE_EXPIRES_IN_SECONDS}`,
        },
      ],
    },
    {
      opener: { id: 'at', text: 'AT' },
      tokens: [{ id: 'atValue', text: `${pickedCapture(policy, 'expires-at') ?? EXAMPLE_AT_CAPTURE}: ${expiresAtMs}` }],
    },
    { opener: { id: 'expires', text: 'EXPIRES' }, tokens: [{ id: 'expiresAt', text: expires }] },
    {
      opener: { id: 'lead', text: 'LEAD' },
      tokens: [
        { id: 'leadSpan', text: `${leadSpan} before` },
        { id: 'leadNext', text: leadNext },
      ],
    },
  ];

  const run = `run ${runAt}`;
  return {
    lines,
    lit: new Set(LIT[policy.kind]),
    timeline:
      policy.kind === 'interval'
        ? { run, next: everyNext }
        : { run, next: leadNext, expiry: { expires: `expires ${expires}`, lead: leadSpan } },
  };
}
