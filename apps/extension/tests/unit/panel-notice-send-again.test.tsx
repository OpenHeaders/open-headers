// @vitest-environment jsdom
/**
 * "Send again" under a notice that says a request's content was not kept.
 *
 * The notice has said the request was not kept: a "Send again" that cannot
 * for want of the request's body adds no sentence, and the reload stands
 * alone. Its button, and a reason that is another fact — the page is gone —
 * are drawn as anywhere: what the page refused at a press stands on a line
 * of its own under the two buttons.
 */

import '../helpers/resize-observer';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import BodyStateView from '@openheaders/ui/panel/components/detail/BodyStateView';
import { BodyCaptureControlContext, type BodyCaptureOffer } from '@openheaders/ui/panel/data/body-capture-control';
import type { BodyState } from '@openheaders/ui/panel/data/response-body-state';
import {
  addsToUnkeptNotice,
  type SendAgainOffer,
  type SendAgainRefusalReason,
} from '@openheaders/ui/panel/data/send-again';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const TOO_EARLY = 'This request was made before Debug mode was last turned on, so its content was not kept.';
const RELEASED = 'Debug mode no longer keeps this content.';
const PAGE_GONE = 'The page that made this request is gone, so it cannot be sent again.';
const PAGE_REFUSED = 'The page could not send this request.';
const RELOAD: BodyCaptureOffer = { control: null, reload: { onReload: vi.fn(), shortcut: '' } };

function draw(state: BodyState, sendAgain: SendAgainOffer) {
  return render(
    <BodyCaptureControlContext.Provider value={RELOAD}>
      <BodyStateView state={state} declaredMime="application/json" noticeLinks={{ sendAgain }} />
    </BodyCaptureControlContext.Provider>,
  );
}

afterEach(() => {
  cleanup();
  unregisterCapability('sendRequestAgain');
});

describe('what an offer adds to a notice that the request was not kept', () => {
  it.each(['body-never-held', 'body-not-kept'] as const)('adds nothing where it cannot for %s', (cannot) => {
    expect(addsToUnkeptNotice({ requestId: 'r1', cannot })).toBe(false);
  });

  it.each([
    'page-gone',
    'not-the-page',
    'debugger-off',
    'in-flight',
    'page-refused',
  ] as const satisfies readonly SendAgainRefusalReason[])('adds its reason where it cannot for %s', (cannot) => {
    expect(addsToUnkeptNotice({ requestId: 'r1', cannot })).toBe(true);
  });

  it('adds its button where the request can be sent', () => {
    expect(addsToUnkeptNotice({ requestId: 'r1' })).toBe(true);
    expect(addsToUnkeptNotice({ requestId: 'r1', ask: { method: 'POST' } })).toBe(true);
  });
});

describe('the notice of a request whose content was not kept', () => {
  it.each([
    ['unwatched', TOO_EARLY, 'body-never-held'],
    ['released', RELEASED, 'body-not-kept'],
  ] as const)(
    'says %s once, with the reload alone, where the body is what "Send again" wants',
    (reason, sentence, cannot) => {
      draw({ kind: 'unavailable', reason }, { requestId: 'r1', cannot });
      expect(screen.getByText(sentence)).toBeTruthy();
      expect(screen.queryByTestId('send-again-cannot')).toBeNull();
      expect(screen.queryByTestId('send-again')).toBeNull();
      expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy();
    },
  );

  it('keeps a reason that is another fact beside the reload', () => {
    draw({ kind: 'unavailable', reason: 'unwatched' }, { requestId: 'r1', cannot: 'page-gone' });
    expect(screen.getByText(TOO_EARLY)).toBeTruthy();
    expect(screen.getByTestId('send-again-cannot').textContent).toBe(PAGE_GONE);
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy();
  });

  it('keeps the button of a request that can be sent, before the reload', () => {
    draw({ kind: 'unavailable', reason: 'unwatched' }, { requestId: 'r1' });
    expect(screen.getByTestId('send-again')).toBeTruthy();
    expect(screen.queryByTestId('send-again-cannot')).toBeNull();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy();
  });

  it('says what the page refused at a press on a line of its own under the two buttons, after its mark', async () => {
    registerCapability('sendRequestAgain', async () => ({ ok: false, reason: 'page-refused' }));
    draw({ kind: 'unavailable', reason: 'unwatched' }, { requestId: 'r1' });

    fireEvent.click(screen.getByTestId('send-again'));

    const line = await screen.findByTestId('send-again-refused');
    expect(line.textContent).toBe(PAGE_REFUSED);
    expect(line.firstElementChild?.getAttribute('class')).toContain('dt-resource-icon--failed');
    const action = line.parentElement;
    expect(action?.className).toBe('dt-response-notice-action');
    expect([...(action?.children ?? [])].map((each) => each.className)).toEqual([
      'dt-again-actions',
      'dt-again-refused dt-col-muted',
    ]);
    expect(screen.getByTestId('send-again')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy();
  });
});
