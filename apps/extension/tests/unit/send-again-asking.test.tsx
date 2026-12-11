// @vitest-environment jsdom
/**
 * "Don't show again" on the question "Send again" asks.
 *
 * The question carries a tick. It stops the question only together with
 * the yes; from then on a request that may change something is sent at the
 * press — from a line's button, from a row's menu and from the Headers
 * section's "Send only" alike — on the person's standing yes, and a GET goes as it always did. Whether the
 * question is asked is a setting of the Network page, on by default, under
 * the host's "Send again"; turned on again, the question comes back.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/devpanel-network';
import '@openheaders/ui/workbench/settings/categories';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { Page } from '@openheaders/core/page-stream';
import type { SendAgainAnswer } from '@openheaders/core/request-lifecycle';
import { SendAgainMenu } from '@openheaders/ui/panel/components/detail/headers/SendAgainMenu';
import { RequestAgainActions } from '@openheaders/ui/panel/components/detail/RequestAgainActions';
import { RequestContextMenu } from '@openheaders/ui/panel/components/traffic/RequestContextMenu';
import { RowSendAgainAsk, type RowSendAgainAskState } from '@openheaders/ui/panel/components/traffic/row-send-again';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { getCategory, getDef } from '@openheaders/ui/workbench/settings/registry';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  get,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePage, makeRow } from '../__factories__/lifecycle';

const KEY = 'devpanelNetwork.askBeforeSendAgain';
const ADDRESS = 'https://api.openheaders.io/v2/user';
const QUESTION = 'Send this request again?';
const TICK = "Don't show again";
const ASKED = { requestId: 'r1', ask: { method: 'POST' } };
const RELOAD = { onReload: () => {}, shortcut: '' };

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

function hostAnswers(answer: SendAgainAnswer) {
  const send = vi.fn(async (_requestId: string, _confirmed: boolean) => answer);
  registerCapability('sendRequestAgain', send);
  return send;
}

/** The question's own confirming button: it says "Send again", as the button that asks does. */
const yes = (): HTMLButtonElement => document.querySelector('.dt-send-again-ask .ant-btn-primary') as HTMLButtonElement;
const tick = (): HTMLInputElement => screen.getByRole('checkbox', { name: TICK }) as HTMLInputElement;
const pressSendAgain = (): boolean => fireEvent.click(screen.getByTestId('send-again'));
const sendAgainFree = () =>
  waitFor(() => expect((screen.getByTestId('send-again') as HTMLButtonElement).disabled).toBe(false));

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  unregisterCapability('sendRequestAgain');
  __resetStoreForTests();
});

describe('the setting', () => {
  it('asks by default, for the person, on the Network page under "Send again", where the host sends again', () => {
    const def = getDef(KEY);
    expect(def?.type).toBe('boolean');
    expect(def?.default).toBe(true);
    expect(def?.getDefault).toBeUndefined();
    expect(def?.scope).toBe('user');
    expect(def?.category).toBe('devpanelNetwork');
    expect(def?.subcategory).toBe('sendAgain');
    expect(def?.requiresCapability).toBe('sendRequestAgain');
    expect(def?.capabilityUnavailableHintKey).toBeTruthy();
    expect(getCategory('devpanelNetwork')?.subcategories?.map((sub) => sub.id)).toContain('sendAgain');
  });
});

describe('the question’s tick', () => {
  it('stands in the question, unticked', async () => {
    hostAnswers({ ok: true, status: 200 });
    render(<RequestAgainActions sendAgain={ASKED} reload={RELOAD} />);

    pressSendAgain();
    await screen.findByText(QUESTION);
    expect(tick().checked).toBe(false);
  });

  it('with the yes, sends the request and stops the question: the next press sends at once', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    render(<RequestAgainActions sendAgain={ASKED} reload={RELOAD} />);

    pressSendAgain();
    await screen.findByText(QUESTION);
    fireEvent.click(tick());
    fireEvent.click(yes());
    expect(send.mock.calls).toEqual([['r1', true]]);
    expect(get(KEY)).toBe(false);

    await sendAgainFree();
    pressSendAgain();
    expect(send.mock.calls).toEqual([
      ['r1', true],
      ['r1', true],
    ]);
  });

  it('without the tick, the yes sends the request and the question stays', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    render(<RequestAgainActions sendAgain={ASKED} reload={RELOAD} />);

    pressSendAgain();
    await screen.findByText(QUESTION);
    fireEvent.click(yes());
    expect(send.mock.calls).toEqual([['r1', true]]);
    expect(get(KEY)).toBe(true);
  });

  it('counts for nothing on Cancel: nothing is sent, the question stays, and it opens unticked again', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    render(<RequestAgainActions sendAgain={ASKED} reload={RELOAD} />);

    pressSendAgain();
    await screen.findByText(QUESTION);
    fireEvent.click(tick());
    fireEvent.click(screen.getByText('Cancel'));
    expect(send).not.toHaveBeenCalled();
    expect(get(KEY)).toBe(true);

    pressSendAgain();
    await waitFor(() => expect(tick().checked).toBe(false));
    expect(send).not.toHaveBeenCalled();
  });

  it('stops the question from a row’s menu too, where it stands in the menu’s place', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    const state: RowSendAgainAskState = { x: 10, y: 10, requestId: 'r1', question: { method: 'DELETE' } };
    render(
      <App>
        <RowSendAgainAsk state={state} onClose={() => {}} />
      </App>,
    );

    await screen.findByText(QUESTION);
    fireEvent.click(tick());
    fireEvent.click(yes());
    expect(send.mock.calls).toEqual([['r1', true]]);
    expect(get(KEY)).toBe(false);
  });
});

describe('with the question stopped', () => {
  beforeEach(() => {
    hostAnswers({ ok: true, status: 200 });
    act(() => set(KEY, false));
  });

  it('a line’s button sends a request that may change something at the press, on the standing yes', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    render(<RequestAgainActions sendAgain={ASKED} reload={RELOAD} />);

    pressSendAgain();
    expect(send.mock.calls).toEqual([['r1', true]]);
    expect(screen.queryByText(QUESTION)).toBeNull();
  });

  it('sends a GET as it always did, with no yes to carry', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={RELOAD} />);

    pressSendAgain();
    expect(send.mock.calls).toEqual([['r1', false]]);
  });

  it('a row’s menu sends it at the press too, and hands nothing to the question', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    const onAskSendAgain = vi.fn<(ask: RowSendAgainAskState) => void>();
    const made = makeRow({
      url: ADDRESS,
      requestId: 'r1',
      method: 'POST',
      completedAtMs: 1_005,
      statusCode: 200,
      harOverrides: { postDataText: '{"name":"John Doe"}' },
    });
    const row: InspectorRowWithFires = { ...made, lifecycle: { ...made.lifecycle, documentId: 'D1' } };
    const pages: Page[] = [{ ...makePage({ startedAtMs: 900 }), documentId: 'D1' }];
    render(
      <App>
        <RequestContextMenu
          state={{ x: 10, y: 10, requestId: 'r1' }}
          row={row}
          allRows={[row]}
          pages={pages}
          onClose={() => {}}
          onAskSendAgain={onAskSendAgain}
          onCopyAsHar={() => {}}
          onSaveAsHar={() => {}}
          onSaveAllAsHar={() => {}}
          onCopyAllAsHar={() => {}}
        />
      </App>,
    );

    fireEvent.click(document.querySelector('.dt-ctx-menu > button') as HTMLButtonElement);
    expect(send.mock.calls).toEqual([['r1', true]]);
    expect(onAskSendAgain).not.toHaveBeenCalled();
  });

  it('the Headers section’s "Send only" sends it at the press too, with no question', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    render(
      <App>
        <SendAgainMenu offer={ASKED} onEditAndSend={() => {}} />
      </App>,
    );

    fireEvent.click(screen.getByTestId('send-again-menu'));
    fireEvent.click(screen.getByTestId('send-again-menu-only'));
    expect(send.mock.calls).toEqual([['r1', true]]);
    expect(screen.queryByText(QUESTION)).toBeNull();
  });

  it('asks again once the setting is turned back on', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    render(<RequestAgainActions sendAgain={ASKED} reload={RELOAD} />);

    act(() => set(KEY, true));
    pressSendAgain();
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });
});
