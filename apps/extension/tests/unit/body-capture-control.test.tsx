/**
 * The host's Debug mode control under the "content is available only with
 * DevTools opened, or with Debug mode on" notice — shown by the Response
 * and Preview panes for a request recorded with its tab's DevTools closed,
 * and only for that reason.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/inspection';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import BodyStateView from '@openheaders/ui/panel/components/detail/BodyStateView';
import PreviewPane from '@openheaders/ui/panel/components/detail/PreviewPane';
import { BodyCaptureControlContext, type BodyCaptureOffer } from '@openheaders/ui/panel/data/body-capture-control';
import type { BodyState } from '@openheaders/ui/panel/data/response-body-state';
import { OwnDebugModeSwitch } from '@openheaders/ui/shared/debug-mode';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  get as getSetting,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findAskCard } from '../helpers/debug-mode-ask';

const HINT = /available in Chrome and Edge/i;
const NOTICE = 'Content is shown for requests made with DevTools open, or with Debug mode on.';
const FEED_CLOSED: BodyState = { kind: 'unavailable', reason: 'feed-closed' };
const CONTROL: BodyCaptureOffer = { control: <span data-testid="host-control">host control</span> };
const CLOSER_REASON = 'Debug mode is paused on this tab.';
const WITH_REASON: BodyCaptureOffer = { ...CONTROL, detail: CLOSER_REASON };

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  unregisterCapability('cdpInspection');
  setCurrentHost('extension');
  __resetStoreForTests();
});

describe('the Response pane', () => {
  it('shows the short notice with the host’s control under it', () => {
    render(
      <BodyCaptureControlContext.Provider value={CONTROL}>
        <BodyStateView state={FEED_CLOSED} declaredMime="application/json" />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getByText('Response body not available')).toBeTruthy();
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(screen.getByTestId('host-control')).toBeTruthy();
  });

  it('shows the notice alone on a surface that offers no control', () => {
    render(<BodyStateView state={FEED_CLOSED} declaredMime="application/json" />);
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(screen.queryByTestId('host-control')).toBeNull();
  });

  it.each(['host', 'cache', 'opaque', 'redirect', 'unknown'] as const)(
    'offers no control under the %s notice',
    (reason) => {
      render(
        <BodyCaptureControlContext.Provider value={CONTROL}>
          <BodyStateView state={{ kind: 'unavailable', reason }} declaredMime="application/json" />
        </BodyCaptureControlContext.Provider>,
      );
      expect(screen.queryByTestId('host-control')).toBeNull();
    },
  );

  it('says the host’s closer reason in place of the notice’s own sentence', () => {
    render(
      <BodyCaptureControlContext.Provider value={WITH_REASON}>
        <BodyStateView state={FEED_CLOSED} declaredMime="application/json" />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getByText('Response body not available')).toBeTruthy();
    expect(screen.getByText(CLOSER_REASON)).toBeTruthy();
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(screen.getByTestId('host-control')).toBeTruthy();
  });

  it('keeps another notice’s own sentence, whatever the host offers', () => {
    render(
      <BodyCaptureControlContext.Provider value={WITH_REASON}>
        <BodyStateView state={{ kind: 'unavailable', reason: 'host' }} declaredMime="application/json" />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.queryByText(CLOSER_REASON)).toBeNull();
    expect(screen.queryByTestId('host-control')).toBeNull();
  });

  it('offers no control while the response is still loading', () => {
    render(
      <BodyCaptureControlContext.Provider value={CONTROL}>
        <BodyStateView state={{ kind: 'loading' }} declaredMime="application/json" />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.queryByTestId('host-control')).toBeNull();
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});

describe('the Preview pane', () => {
  it('shows the same notice and control', () => {
    render(
      <BodyCaptureControlContext.Provider value={CONTROL}>
        <PreviewPane state={FEED_CLOSED} mime="application/json" size={0} />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(screen.getByTestId('host-control')).toBeTruthy();
  });

  it('offers no control under another notice', () => {
    render(
      <BodyCaptureControlContext.Provider value={WITH_REASON}>
        <PreviewPane state={{ kind: 'unavailable', reason: 'host' }} mime="application/json" size={0} />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.queryByTestId('host-control')).toBeNull();
    expect(screen.queryByText(CLOSER_REASON)).toBeNull();
  });

  it('says the host’s closer reason in place of the notice’s own sentence', () => {
    render(
      <BodyCaptureControlContext.Provider value={WITH_REASON}>
        <PreviewPane state={FEED_CLOSED} mime="application/json" size={0} />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getByText(CLOSER_REASON)).toBeTruthy();
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(screen.getByTestId('host-control')).toBeTruthy();
  });
});

describe('OwnDebugModeSwitch — the in-browser panel’s control', () => {
  it('drives this browser’s own Debug mode, asking before it turns it on', async () => {
    registerCapability('cdpInspection', () => true);
    render(<OwnDebugModeSwitch />);
    const toggle = screen.getByRole('switch') as HTMLButtonElement;
    await waitFor(() => expect(toggle.className).not.toContain('ant-switch-loading'));
    expect(toggle.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(toggle);
    const asked = await findAskCard();
    expect(getSetting('inspection.cdpEnabled')).toBe(false);
    // The switch's hint steps aside for the question: Escape must reach the card, not a hint over it.
    fireEvent.mouseEnter(toggle);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(document.querySelector('.ant-tooltip:not(.ant-tooltip-hidden)')).toBeNull();

    fireEvent.click(within(asked).getByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    expect(getSetting('inspection.cdpEnabled')).toBe(true);

    // Off again is one press.
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('false'));
    expect(getSetting('inspection.cdpEnabled')).toBe(false);
  });

  it('is disabled with the Chrome / Edge hint where the browser cannot drive its debugger', () => {
    const { container } = render(<OwnDebugModeSwitch />);
    expect((screen.getByRole('switch') as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelector('[aria-disabled="true"]')?.getAttribute('aria-label')).toMatch(HINT);
  });

  it('renders nothing on a host that is not a browser', () => {
    setCurrentHost('desktop');
    const { container } = render(<OwnDebugModeSwitch />);
    expect(container.firstChild).toBeNull();
  });
});

describe('a notice that leads on', () => {
  const WEBSOCKET: BodyState = { kind: 'not-applicable', reason: 'websocket' };
  const EVENT_STREAM: BodyState = { kind: 'not-applicable', reason: 'event-stream' };
  const onReload = vi.fn();
  const RELOAD: BodyCaptureOffer = { control: null, reload: { onReload, shortcut: '' } };
  const NEWER = 'A newer request to this address is listed with its content.';
  const NOT_MADE_AGAIN = 'The page has loaded again since, without making this request.';

  it('a WebSocket’s notice opens its Messages tab', () => {
    const onOpenStreamTab = vi.fn();
    render(<BodyStateView state={WEBSOCKET} declaredMime="" noticeLinks={{ onOpenStreamTab }} />);
    expect(screen.getByText('WebSocket connection upgraded — see the Messages tab')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open Messages' }));
    expect(onOpenStreamTab).toHaveBeenCalledTimes(1);
  });

  it('an event stream’s notice opens its EventStream tab, in Preview too', () => {
    const onOpenStreamTab = vi.fn();
    render(<PreviewPane state={EVENT_STREAM} mime="text/event-stream" size={0} noticeLinks={{ onOpenStreamTab }} />);
    expect(screen.getByText('No preview available')).toBeTruthy();
    expect(screen.getByText('Server-sent events — see the EventStream tab')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open EventStream' }));
    expect(onOpenStreamTab).toHaveBeenCalledTimes(1);
  });

  it('offers no tab where none was handed in, nor under another no-body notice', () => {
    const view = render(<BodyStateView state={WEBSOCKET} declaredMime="" />);
    expect(screen.queryByRole('button')).toBeNull();
    view.unmount();
    render(
      <BodyStateView
        state={{ kind: 'not-applicable', reason: 'head' }}
        declaredMime=""
        noticeLinks={{ onOpenStreamTab: () => {} }}
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each(['feed-closed', 'unwatched', 'released'] as const)(
    'a later request with its content is the one offered under a %s notice, in the host’s place',
    (reason) => {
      const onOpenNewerRequest = vi.fn();
      render(
        <BodyCaptureControlContext.Provider value={WITH_REASON}>
          <BodyStateView
            state={{ kind: 'unavailable', reason }}
            declaredMime="application/json"
            noticeLinks={{ onOpenNewerRequest, loadedAgain: true }}
          />
        </BodyCaptureControlContext.Provider>,
      );
      expect(screen.getByText('Response body not available')).toBeTruthy();
      expect(screen.getByText(NEWER)).toBeTruthy();
      expect(screen.queryByText(CLOSER_REASON)).toBeNull();
      expect(screen.queryByTestId('host-control')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Open the newer request' }));
      expect(onOpenNewerRequest).toHaveBeenCalledTimes(1);
    },
  );

  it('a later request that shares the path alone is offered as one whose query differs', () => {
    const onOpenNewerRequest = vi.fn();
    render(
      <BodyStateView
        state={FEED_CLOSED}
        declaredMime="application/json"
        noticeLinks={{ onOpenNewerRequest, newerQueryDiffers: true }}
      />,
    );
    expect(screen.getByText('A newer request to this path is listed, with a different query.')).toBeTruthy();
    expect(screen.queryByText(NEWER)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open the newer request' }));
    expect(onOpenNewerRequest).toHaveBeenCalledTimes(1);
  });

  it('a host whose way forward is a reload has it drawn under the notice', () => {
    render(
      <BodyCaptureControlContext.Provider value={RELOAD}>
        <BodyStateView state={FEED_CLOSED} declaredMime="application/json" />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getAllByRole('button').map((each) => each.textContent)).toEqual(['Reload page']);
    fireEvent.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('the request’s own "Send again" stands before that reload, in Preview too', () => {
    render(
      <BodyCaptureControlContext.Provider value={RELOAD}>
        <PreviewPane
          state={FEED_CLOSED}
          mime="application/json"
          size={0}
          noticeLinks={{ sendAgain: { requestId: 'r1' } }}
        />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getAllByRole('button').map((each) => each.textContent)).toEqual(['Send again', 'Reload page']);
  });

  it('no "Send again" stands under a control that is not a reload', () => {
    render(
      <BodyCaptureControlContext.Provider value={CONTROL}>
        <BodyStateView
          state={FEED_CLOSED}
          declaredMime="application/json"
          noticeLinks={{ sendAgain: { requestId: 'r1' } }}
        />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getByTestId('host-control')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('once the page has loaded again without the request, a reload is no longer offered', () => {
    render(
      <BodyCaptureControlContext.Provider value={RELOAD}>
        <PreviewPane state={FEED_CLOSED} mime="application/json" size={0} noticeLinks={{ loadedAgain: true }} />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getByText(NOT_MADE_AGAIN)).toBeTruthy();
    expect(screen.queryByTestId('host-control')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('a control that is not a reload stays, whatever the page did since', () => {
    render(
      <BodyCaptureControlContext.Provider value={CONTROL}>
        <BodyStateView state={FEED_CLOSED} declaredMime="application/json" noticeLinks={{ loadedAgain: true }} />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(screen.getByTestId('host-control')).toBeTruthy();
  });

  it('a body that failed to load is led nowhere', () => {
    render(
      <BodyCaptureControlContext.Provider value={RELOAD}>
        <BodyStateView
          state={{ kind: 'unavailable', reason: 'unknown' }}
          declaredMime="application/json"
          noticeLinks={{ onOpenNewerRequest: () => {}, loadedAgain: true }}
        />
      </BodyCaptureControlContext.Provider>,
    );
    expect(screen.getByText('Failed to load response data')).toBeTruthy();
    expect(screen.queryByText(NEWER)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
