// @vitest-environment jsdom
/**
 * What a person built in two of the toolbar's menus is the window's own
 * (`window-view-choices`): the levels of the Network list's Custom (nested)
 * sort, and the numbers typed into the throttle's Custom form. Each is as
 * it was left once the panel has mounted its content again for another
 * tab; the throttle that is applied stays its tab's, and the form shows it.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema';
import type { NetworkThrottleConditions } from '@openheaders/core/types';
import { NetworkThrottleControl } from '@openheaders/ui/panel/components/NetworkThrottleControl';
import { useNetworkView } from '@openheaders/ui/panel/components/traffic/use-network-view';
import { WindowViewChoicesProvider } from '@openheaders/ui/panel/data/window-view-choices';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

/** The panel's content for one tab, under the window's holder. */
function onTab(tab: string, content: ReactElement): ReactElement {
  return (
    <WindowViewChoicesProvider>
      <div key={tab}>{content}</div>
    </WindowViewChoicesProvider>
  );
}

/** Opens a toolbar menu by its trigger, then the builder behind one of its rows. */
async function openBuilder(trigger: string, row: string, title: string): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${trigger}`) }));
  fireEvent.mouseEnter(await screen.findByText(row));
  await screen.findByText(title);
}

describe('the Custom (nested) sort’s levels', () => {
  function Sort() {
    return <>{useNetworkView().sortMenu}</>;
  }
  const openLevels = (): Promise<void> => openBuilder('Sort', 'Custom (nested)', 'Sort by, in order');
  const levels = (): number => document.querySelectorAll('.dt-sortmode-builder-row').length;

  it('are as built on the tab the panel moves to', async () => {
    const view = render(onTab('first', <Sort />));
    await openLevels();
    expect(levels()).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: '+ Add level' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add level' }));
    expect(levels()).toBe(2);
    const second = screen.getAllByRole('combobox')[2] as HTMLSelectElement;
    const picked = second.value;

    view.rerender(onTab('second', <Sort />));
    expect(second.isConnected).toBe(false);
    await openLevels();
    expect(levels()).toBe(2);
    expect((screen.getAllByRole('combobox')[2] as HTMLSelectElement).value).toBe(picked);

    // Taken out there, a level is gone on the first tab too.
    fireEvent.click(screen.getByRole('button', { name: 'Remove level 1' }));
    view.rerender(onTab('first', <Sort />));
    await openLevels();
    expect(levels()).toBe(1);
  });

  it('go with the list where no holder is mounted', async () => {
    const alone = (tab: string) => (
      <div key={tab}>
        <Sort />
      </div>
    );
    const view = render(alone('first'));
    await openLevels();
    fireEvent.click(screen.getByRole('button', { name: '+ Add level' }));
    expect(levels()).toBe(1);

    view.rerender(alone('second'));
    await openLevels();
    expect(levels()).toBe(0);
  });
});

describe('the throttle’s Custom form', () => {
  const setConditions = vi.fn<(conditions: NetworkThrottleConditions | null) => void>();
  const NOT_THROTTLED = (
    <NetworkThrottleControl profileKey="none" conditions={null} setConditions={setConditions} cdpOwned />
  );
  const openForm = (trigger = 'No throttling'): Promise<void> => openBuilder(trigger, 'Custom…', 'Custom throttling');
  const field = (name: string): HTMLInputElement =>
    screen.getByRole('spinbutton', { name: new RegExp(`^${name}`) }) as HTMLInputElement;
  const typed = (): string[] => ['Download', 'Upload', 'Latency'].map((name) => field(name).value);

  afterEach(() => setConditions.mockClear());

  it('is as typed on the tab the panel moves to, and Apply sets it on that tab', async () => {
    const view = render(onTab('first', NOT_THROTTLED));
    await openForm();
    expect(typed()).toEqual(['1000', '1000', '0']);
    fireEvent.change(field('Upload'), { target: { value: '250' } });
    fireEvent.change(field('Latency'), { target: { value: '120' } });
    fireEvent.change(field('Download'), { target: { value: '500' } });
    expect(typed()).toEqual(['500', '250', '120']);
    expect(setConditions).not.toHaveBeenCalled();

    view.rerender(onTab('second', NOT_THROTTLED));
    await openForm();
    expect(typed()).toEqual(['500', '250', '120']);
    // A number typed there changes that number alone.
    fireEvent.change(field('Upload'), { target: { value: '300' } });
    expect(typed()).toEqual(['500', '300', '120']);

    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(setConditions).toHaveBeenCalledExactlyOnceWith({
      offline: false,
      latencyMs: 120,
      downloadThroughputBps: 62_500,
      uploadThroughputBps: 37_500,
    });
  });

  it('shows the custom profile applied on the tab it is drawn for', async () => {
    const view = render(onTab('first', NOT_THROTTLED));
    await openForm();
    fireEvent.change(field('Download'), { target: { value: '500' } });

    const applied: NetworkThrottleConditions = {
      offline: false,
      latencyMs: 40,
      downloadThroughputBps: 250_000,
      uploadThroughputBps: 25_000,
    };
    view.rerender(
      onTab(
        'second',
        <NetworkThrottleControl profileKey="custom" conditions={applied} setConditions={setConditions} cdpOwned />,
      ),
    );
    await openForm('Custom');
    expect(typed()).toEqual(['2000', '200', '40']);
  });

  it('starts over with its control where no holder is mounted', async () => {
    const alone = (tab: string) => <div key={tab}>{NOT_THROTTLED}</div>;
    const view = render(alone('first'));
    await openForm();
    fireEvent.change(field('Download'), { target: { value: '500' } });

    view.rerender(alone('second'));
    await openForm();
    expect(typed()).toEqual(['1000', '1000', '0']);
  });
});
