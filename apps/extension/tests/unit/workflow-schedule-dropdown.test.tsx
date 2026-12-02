// @vitest-environment jsdom
/**
 * The schedule in a workflow's header (the workflow runs plan, Decisions
 * log, S42): when the workflow runs, in a word; under a press the four
 * kinds of schedule with the one in force checked, and that kind's own
 * fields under the list — and under the fields the kind's slice of one
 * example (S43).
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { DraftWorkflow } from '@openheaders/core/live';
import type { RefreshPolicy } from '@openheaders/core/types';
import ScheduleDropdown, { type SchedulePauseRow } from '@openheaders/ui/workbench/components/live/ScheduleDropdown';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type React from 'react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// The antd dropdown measures itself via rc-resize-observer; jsdom
// doesn't ship a ResizeObserver.
beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

afterEach(cleanup);

const MANUAL: RefreshPolicy = { kind: 'manual' };

const CALLS: DraftWorkflow['steps'] = [
  {
    uid: 'stplogin',
    id: 'login',
    requestUid: 'reqlogin',
    captures: [
      {
        uid: 'capexprs',
        name: 'expires',
        extractor: { kind: 'json-path', path: '$.expires_in' },
        exposed: false,
        liveName: '',
      },
    ],
  },
];

const WITH_SESSION: DraftWorkflow['steps'] = [
  { uid: 'stplistn', id: 'probe', action: 'listen', sessionRequestUid: 'mqttreq1', timeoutMs: 10_000, captures: [] },
  ...CALLS,
];

const Harness: React.FC<{
  initial: RefreshPolicy;
  steps?: DraftWorkflow['steps'];
  readOnly?: boolean;
  onRefresh?: (next: RefreshPolicy) => void;
  pause?: SchedulePauseRow;
}> = ({ initial, steps = CALLS, readOnly, onRefresh, pause }) => {
  const [refresh, setRefresh] = useState(initial);
  return (
    <ScheduleDropdown
      draft={{ name: 'Token chain', description: '', steps, refresh, enabled: true, waitBetweenCallsMs: 0 }}
      readOnly={readOnly}
      pause={pause}
      onChange={(next) => {
        setRefresh(next);
        onRefresh?.(next);
      }}
    />
  );
};

const word = () => screen.getByTestId('wf-header-schedule');
const kind = (id: RefreshPolicy['kind']) => screen.getByTestId(`wf-schedule-kind-${id}`);
const checked = () =>
  (['manual', 'interval', 'expires-in', 'expires-at'] as const).filter(
    (id) => kind(id).getAttribute('data-checked') === 'true',
  );
/** The lit slice of the example under the fields, in the card's order. */
const lit = () =>
  Array.from(screen.getByTestId('wf-schedule-example').querySelectorAll('.oh-info-eg-hl')).map(
    (token) => token.textContent,
  );

describe('the header’s schedule', () => {
  it('says a run by hand in a word, and a press lists the four kinds with that one checked and no fields', () => {
    render(<Harness initial={MANUAL} />);

    expect(word().textContent).toBe('Manual');
    expect(screen.queryByTestId('wf-schedule-menu')).toBeNull();
    fireEvent.click(word());

    expect(kind('manual').textContent).toBe('Manual only');
    expect(kind('interval').textContent).toBe('Fixed interval');
    expect(kind('expires-in').textContent).toBe('Expires in N seconds (relative)');
    expect(kind('expires-at').textContent).toBe('Expires at epoch ms (absolute)');
    expect(checked()).toEqual(['manual']);
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('a fixed interval starts at five minutes, and the list stays open with its length under it', () => {
    const onRefresh = vi.fn();
    render(<Harness initial={MANUAL} onRefresh={onRefresh} />);
    fireEvent.click(word());

    fireEvent.click(kind('interval'));

    expect(onRefresh).toHaveBeenLastCalledWith({ kind: 'interval', seconds: 300 });
    expect(word().textContent).toBe('Every 5 min');
    expect(checked()).toEqual(['interval']);
    expect(screen.getByRole<HTMLInputElement>('combobox', { name: 'Fixed interval' }).value).toBe('5 min');
    // Under the field: the example with the interval's row lit, the run on a line, the kind's sentence.
    expect(lit()).toEqual(['EVERY', '5 min', 'next run 10:05:00']);
    expect(screen.getByTestId('wf-schedule-line').textContent).toBe('run 10:00:00next run 10:05:00');
    expect(screen.getByTestId('wf-schedule-says').textContent).toBe('Runs again 5 min after each run.');
  });

  it('an expiry reads the workflow’s first capture thirty seconds ahead, and shows what the capture must hold', () => {
    const onRefresh = vi.fn();
    render(<Harness initial={{ kind: 'interval', seconds: 300 }} onRefresh={onRefresh} />);
    fireEvent.click(word());

    fireEvent.click(kind('expires-in'));

    expect(onRefresh).toHaveBeenLastCalledWith({
      kind: 'expires-in',
      stepId: 'login',
      captureName: 'expires',
      leadSeconds: 30,
    });
    expect(word().textContent).toBe('Before expiry');
    expect(screen.getByTestId('wf-settings-capture').textContent).toContain('login.expires');
    expect(screen.getByTestId('wf-settings-lead')).toHaveProperty('value', '30');
    // The example reads the capture by the workflow's own name for it, and lights the seconds' slice.
    expect(lit()).toEqual([
      'IN',
      'login.expires: 3600',
      'EXPIRES',
      '11:00:00',
      'LEAD',
      '30 s before',
      'next run 10:59:30',
    ]);
    expect(screen.getByTestId('wf-schedule-line').textContent).toBe(
      'run 10:00:00next run 10:59:30expires 11:00:0030 s',
    );
    expect(screen.getByTestId('wf-schedule-says').textContent).toBe(
      'Reads the capture as seconds from the run, and runs again 30 s before they are up.',
    );

    // The lead typed is the example's lead.
    fireEvent.change(screen.getByTestId('wf-settings-lead'), { target: { value: '90' } });
    expect(lit()).toContain('next run 10:58:30');
  });

  it('an expiry at a moment lights the epoch’s slice, by the example’s capture while the workflow has none', () => {
    render(
      <Harness
        initial={{ kind: 'expires-at', stepId: '', captureName: '', leadSeconds: 30 }}
        steps={[{ uid: 'stplogin', id: 'login', requestUid: 'reqlogin', captures: [] }]}
      />,
    );
    fireEvent.click(word());

    expect(screen.getByTestId('wf-schedule-example').getAttribute('data-kind')).toBe('expires-at');
    expect(lit()[0]).toBe('AT');
    expect(lit()[1]).toMatch(/^login\.exp: \d{13}$/);
    expect(screen.getByTestId('wf-schedule-says').textContent).toBe(
      'Reads the capture as a moment in epoch milliseconds, and runs again 30 s before it.',
    );
  });

  it('the kind already in force, pressed again, keeps what was set under it', () => {
    const onRefresh = vi.fn();
    render(<Harness initial={{ kind: 'interval', seconds: 900 }} onRefresh={onRefresh} />);
    fireEvent.click(word());

    fireEvent.click(kind('interval'));

    expect(onRefresh).not.toHaveBeenCalled();
    expect(word().textContent).toBe('Every 15 min');
  });

  it('Manual only takes a scheduled workflow back to a run by hand', () => {
    const onRefresh = vi.fn();
    render(
      <Harness
        initial={{ kind: 'expires-at', stepId: 'login', captureName: 'expires', leadSeconds: 30 }}
        onRefresh={onRefresh}
      />,
    );
    expect(word().textContent).toBe('Before expiry');
    fireEvent.click(word());
    expect(checked()).toEqual(['expires-at']);

    fireEvent.click(kind('manual'));

    expect(onRefresh).toHaveBeenLastCalledWith({ kind: 'manual' });
    expect(word().textContent).toBe('Manual');
  });

  it('a workflow that holds a session step sets its schedule like any other: the list opens, and a kind is picked', () => {
    const onRefresh = vi.fn();
    render(<Harness initial={MANUAL} steps={WITH_SESSION} onRefresh={onRefresh} />);

    expect(word().textContent).toBe('Manual');
    expect(word()).toHaveProperty('disabled', false);
    expect(screen.queryByRole('button', { name: 'About Runs' })).toBeNull();
    fireEvent.click(word());
    fireEvent.click(kind('interval'));
    expect(onRefresh).toHaveBeenLastCalledWith({ kind: 'interval', seconds: 300 });
    expect(word().textContent).toBe('Every 5 min');
  });

  it('where the host fires no schedule of a session workflow, an (i) beside a schedule that is set names who does', async () => {
    render(<Harness initial={{ kind: 'interval', seconds: 300 }} steps={WITH_SESSION} />);

    expect(word()).toHaveProperty('disabled', false);
    fireEvent.click(screen.getByRole('button', { name: 'About Runs' }));
    expect(
      await screen.findByText('A workflow with session steps runs on its schedule in the desktop app or on a server.'),
    ).toBeTruthy();
  });

  it('says nothing of another host for a workflow of calls, or where this host fires the schedule itself', () => {
    const calls = render(<Harness initial={{ kind: 'interval', seconds: 300 }} />);
    expect(screen.queryByRole('button', { name: 'About Runs' })).toBeNull();
    calls.unmount();

    registerCapability('workflowSessionSchedule', () => true);
    try {
      render(<Harness initial={{ kind: 'interval', seconds: 300 }} steps={WITH_SESSION} />);
      expect(screen.queryByRole('button', { name: 'About Runs' })).toBeNull();
    } finally {
      unregisterCapability('workflowSessionSchedule');
    }
  });

  it('offers a session step’s capture as the source of an expiry', () => {
    const steps: DraftWorkflow['steps'] = [
      WITH_SESSION[0],
      {
        uid: 'stpexpct',
        id: 'status',
        action: 'expect',
        on: 'probe',
        after: 'probe',
        match: [],
        timeoutMs: 10_000,
        captures: [
          {
            uid: 'capttl00',
            name: 'ttl',
            extractor: { kind: 'json-path', path: '$.ttl' },
            exposed: false,
            liveName: 'ttl',
          },
        ],
      },
    ];
    const onRefresh = vi.fn();
    render(<Harness initial={MANUAL} steps={steps} onRefresh={onRefresh} />);

    fireEvent.click(word());
    fireEvent.click(kind('expires-in'));
    expect(onRefresh).toHaveBeenLastCalledWith({
      kind: 'expires-in',
      stepId: 'status',
      captureName: 'ttl',
      leadSeconds: 30,
    });
  });

  it('a read-only workflow says its schedule and lists nothing', () => {
    render(<Harness initial={{ kind: 'interval', seconds: 300 }} readOnly />);

    expect(word().textContent).toBe('Every 5 min');
    expect(word()).toHaveProperty('disabled', true);
  });
});

// The workflow runs plan, Decisions log, S58 and S83: a saved workflow's
// list opens with its pause, above a divider — an act, not a kind.

describe('a saved workflow’s pause, first in the schedule’s list', () => {
  const EVERY_FIVE: RefreshPolicy = { kind: 'interval', seconds: 300 };
  const pauseRow = () => screen.getByTestId('wf-schedule-pause');
  const isOpen = () => word().classList.contains('ant-dropdown-open');
  const rows = () => within(screen.getByTestId('wf-schedule-menu')).getAllByRole('menuitem');

  it('a draft never saved lists the four kinds and no pause', () => {
    render(<Harness initial={EVERY_FIVE} />);
    fireEvent.click(word());

    expect(screen.queryByTestId('wf-schedule-pause')).toBeNull();
    expect(rows()).toHaveLength(4);
  });

  it('a workflow nobody paused lists Pause schedule above a divider and the kinds, with no time beside it', () => {
    render(
      <Harness
        initial={EVERY_FIVE}
        pause={{ paused: false, pausedAt: undefined, pressing: false, onPress: vi.fn() }}
      />,
    );
    fireEvent.click(word());

    expect(rows()).toHaveLength(5);
    expect(rows()[0].contains(pauseRow())).toBe(true);
    expect(pauseRow().textContent).toBe('Pause schedule');
    expect(screen.queryByTestId('wf-schedule-pause-when')).toBeNull();
    expect(within(screen.getByTestId('wf-schedule-menu')).getAllByRole('separator')).toHaveLength(1);
    expect(checked()).toEqual(['interval']);
  });

  it('a press of it acts at once and closes the list, the draft’s schedule as it was', () => {
    const onPress = vi.fn();
    const onRefresh = vi.fn();
    render(
      <Harness
        initial={EVERY_FIVE}
        onRefresh={onRefresh}
        pause={{ paused: false, pausedAt: undefined, pressing: false, onPress }}
      />,
    );
    fireEvent.click(word());
    expect(isOpen()).toBe(true);

    fireEvent.click(pauseRow());

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRefresh).not.toHaveBeenCalled();
    expect(isOpen()).toBe(false);
    expect(word().textContent).toBe('Every 5 min');
  });

  it('a paused workflow lists Resume schedule, with when it was paused beside it', () => {
    const onPress = vi.fn();
    const pausedAt = Date.now() - 2 * 3_600_000;
    render(<Harness initial={EVERY_FIVE} pause={{ paused: true, pausedAt, pressing: false, onPress }} />);
    fireEvent.click(word());

    expect(pauseRow().getAttribute('data-paused')).toBe('true');
    expect(pauseRow().textContent).toBe('Resume schedulepaused · 2h ago');
    expect(screen.getByTestId('wf-schedule-pause-when').textContent).toBe('paused · 2h ago');

    fireEvent.click(pauseRow());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a paused workflow says who paused it beside Resume schedule, where the pause names a person', () => {
    const pausedAt = Date.now() - 2 * 3_600_000;
    render(
      <Harness
        initial={EVERY_FIVE}
        pause={{ paused: true, pausedAt, pausedBy: 'John Doe', pressing: false, onPress: vi.fn() }}
      />,
    );
    fireEvent.click(word());

    expect(screen.getByTestId('wf-schedule-pause-when').textContent).toBe('paused by John Doe · 2h ago');
  });

  it('between a press and its answer the row is off', () => {
    const onPress = vi.fn();
    render(<Harness initial={EVERY_FIVE} pause={{ paused: false, pausedAt: undefined, pressing: true, onPress }} />);
    fireEvent.click(word());

    expect(rows()[0].getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(pauseRow());
    expect(onPress).not.toHaveBeenCalled();
  });
});
