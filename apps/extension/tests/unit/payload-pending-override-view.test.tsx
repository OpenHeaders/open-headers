// @vitest-environment jsdom
/**
 * The comparison made ahead of time, on the Payload tab: a request no
 * request-body rule fired on, beside the body a live rule would send in its
 * place on the next one.
 *
 * Pins the line over it (the rule applies from the next request, with the
 * request's own "Send again" and the host's reload; then the lead to the
 * request the rule did fire on), the two captions and their order, the diff
 * one press away where both bodies are text, the CTA that edits that rule
 * in place of making a second one, a script's side, each way the request's
 * own body is drawn — a text, bytes, form fields, a notice of a body
 * nothing kept — and that a rule that DID fire keeps its own comparison.
 */

import '../helpers/resize-observer';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { InspectorHarEntry, RequestBodyRule } from '@openheaders/core/types';
import PayloadView from '@openheaders/ui/panel/components/detail/PayloadView';
import { PageReloadOfferContext } from '@openheaders/ui/panel/data/page-reload-offer';
import type { PendingRequestBodyOverride } from '@openheaders/ui/panel/data/pending-request-body-override';
import { TabDebugStandingContext } from '@openheaders/ui/panel/data/tab-debug-standing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeHar } from '../__factories__/lifecycle';

const { openPopover } = vi.hoisted(() => ({ openPopover: vi.fn() }));

vi.mock('@openheaders/ui/panel/components/RulePopoverHost', () => ({
  useRulePopover: () => ({ open: openPopover }),
}));
// Monaco is out of scope in jsdom: each viewer's stand-in draws what it was handed.
vi.mock('@openheaders/ui/panel/components/detail/TextBodyViewer', () => ({
  default: (props: { text: string; toolbarAction?: React.ReactNode; toolbarTrailing?: React.ReactNode }) => (
    <div>
      <pre data-testid="text-body">{props.text}</pre>
      {props.toolbarAction}
      {props.toolbarTrailing}
    </div>
  ),
}));
vi.mock('@openheaders/ui/panel/components/detail/DiffBodyView', () => ({
  default: (props: {
    original: string;
    modified: string;
    originalLabel: string;
    modifiedLabel: string;
    overrideAction?: React.ReactNode;
  }) => (
    <div data-testid="diff">
      <span data-testid="diff-before">{`${props.originalLabel} | ${props.original}`}</span>
      <span data-testid="diff-after">{`${props.modifiedLabel} | ${props.modified}`}</span>
      {props.overrideAction}
    </div>
  ),
}));

const ADDRESS = 'https://api.openheaders.io/v2/orders';
const OWN_BODY = '{"buyer":"John Doe"}';
const RULE_BODY = '{"buyer":"Jane Doe"}';
const APPLIES_NEXT = 'The rule “Order body” applies from the next request.';
const THIS_REQUEST = 'This request';
const NEXT_REQUEST = 'Next request · with the rule';
const EDIT = 'Edit request body override';
const CREATE = 'Override request body';

const rule: RequestBodyRule = {
  schemaVersion: 5,
  uid: 'B1',
  path: 'rules/API/Order body',
  name: 'Order body',
  enabled: true,
  published: true,
  type: 'request-body',
  conditions: [],
  action: { bodyType: 'static', requestBody: RULE_BODY, resourceType: 'rest' },
};

const FIXED: PendingRequestBodyOverride = { rule, body: { kind: 'fixed', content: RULE_BODY } };
const SCRIPT: PendingRequestBodyOverride = { rule, body: { kind: 'script' } };

/** A POST whose record holds its JSON body. */
const posted = (): InspectorHarEntry =>
  makeHar(ADDRESS, { method: 'POST', postDataText: OWN_BODY, postDataMime: 'application/json' });

const RELOAD = { onReload: vi.fn(), shortcut: '' };
const withReload = (view: React.ReactNode) => (
  <PageReloadOfferContext.Provider value={RELOAD}>{view}</PageReloadOfferContext.Provider>
);
const line = (): HTMLElement => screen.getByTestId('pending-override-line');
const captions = (): string[] =>
  [...document.querySelectorAll('.dt-body-split-label')].map((each) => each.childNodes[0]?.textContent ?? '');
const textBodies = (): string[] => screen.getAllByTestId('text-body').map((each) => each.textContent ?? '');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('the Payload tab, for a request a live request-body rule would meet next time', () => {
  it('sets the rule’s whole body beside the request’s own, under the line and the host’s reload', () => {
    render(withReload(<PayloadView har={posted()} pendingOverride={FIXED} />));

    expect(line().textContent).toContain(APPLIES_NEXT);
    expect([...line().querySelectorAll('button')].map((each) => each.textContent)).toEqual(['Reload page']);
    expect(screen.queryByTestId('diff')).toBeNull();
    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(textBodies()).toEqual([OWN_BODY, RULE_BODY]);
    expect(screen.getByText('Request Body (application/json)')).toBeTruthy();
  });

  it('offers the request’s own "Send again" before the reload, which stands plain beside it', () => {
    render(
      withReload(
        <PayloadView har={posted()} pendingOverride={FIXED} pendingLinks={{ sendAgain: { requestId: 'r1' } }} />,
      ),
    );

    const buttons = [...line().querySelectorAll('button')];
    expect(buttons.map((each) => each.textContent)).toEqual(['Send again', 'Reload page']);
    expect(buttons[0].className).toContain('dt-btn-primary');
    expect(buttons[1].className).not.toContain('dt-btn-primary');
  });

  it('says the line alone on a host that cannot load the page again', () => {
    render(<PayloadView har={posted()} pendingOverride={FIXED} />);

    expect(line().textContent).toBe(APPLIES_NEXT);
    expect(line().querySelector('button')).toBeNull();
  });

  it('as a diff, reads from the request’s own body to the rule’s, and back to the two whole bodies', async () => {
    render(<PayloadView har={posted()} pendingOverride={FIXED} />);

    fireEvent.click(screen.getByRole('button', { name: 'Diff' }));
    await screen.findByTestId('diff');
    expect(line().textContent).toBe(APPLIES_NEXT);
    expect(screen.getByTestId('diff-before').textContent).toBe(`${THIS_REQUEST} | ${OWN_BODY}`);
    expect(screen.getByTestId('diff-after').textContent).toBe(`${NEXT_REQUEST} | ${RULE_BODY}`);
  });

  it('swapped, leads with the rule’s body', () => {
    render(<PayloadView har={posted()} pendingOverride={FIXED} />);

    fireEvent.click(screen.getByRole('button', { name: 'Swap sides' }));
    expect(captions()).toEqual([NEXT_REQUEST, THIS_REQUEST]);
    expect(textBodies()).toEqual([RULE_BODY, OWN_BODY]);
    expect(screen.getByRole('button', { name: 'Diff' })).toBeTruthy();
  });

  it('edits that rule from the button under the pane, where a create was handed in too', () => {
    const onOverrideRequestBody = vi.fn();
    render(<PayloadView har={posted()} pendingOverride={FIXED} onOverrideRequestBody={onOverrideRequestBody} />);

    expect(screen.queryByRole('button', { name: CREATE })).toBeNull();
    const edit = screen.getByRole('button', { name: EDIT });
    expect(edit.getAttribute('title')).toBe('Edit the rule that applies from the next request');
    // Two override buttons do not fit a pane's toolbar: they stand in the section's bar, under the comparison.
    expect(edit.closest('.dt-payload-footer')).not.toBeNull();
    fireEvent.click(edit);
    expect(openPopover).toHaveBeenCalledWith({ anchorEl: edit, rule }, { pinned: true });
    expect(onOverrideRequestBody).not.toHaveBeenCalled();
  });

  it('once the page has made the request again with the rule applied, leads to that request', () => {
    const onOpenNewerRequest = vi.fn();
    render(withReload(<PayloadView har={posted()} pendingOverride={FIXED} pendingLinks={{ onOpenNewerRequest }} />));

    expect(line().textContent).toContain('The page has made this request again, with the rule applied.');
    expect(line().textContent).not.toContain(APPLIES_NEXT);
    expect(line().querySelectorAll('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Open the newer request' }));
    expect(onOpenNewerRequest).toHaveBeenCalledTimes(1);
  });

  it('sets a script’s side beside the request’s own body, as worked out when the request runs', () => {
    render(<PayloadView har={posted()} pendingOverride={SCRIPT} onOverrideRequestBody={vi.fn()} />);

    expect(line().textContent).toBe(APPLIES_NEXT);
    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(textBodies()).toEqual([OWN_BODY]);
    expect(screen.queryByRole('button', { name: 'Diff' })).toBeNull();
    expect(screen.getByText('Worked out when the request runs')).toBeTruthy();
    expect(
      screen.getByText('This rule builds the request body with a script, so it cannot be shown ahead of time.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: EDIT })).toBeTruthy();
  });

  it('keeps bytes as bytes beside the rule’s body, with no diff between them', () => {
    const har = {
      ...makeHar(ADDRESS, { method: 'POST', postDataText: '\u0000ÿ', postDataMime: 'application/octet-stream' }),
      _ohRequestBodyBase64: 'AP8QgEpvaG4=',
    };
    const { container } = render(<PayloadView har={har} pendingOverride={FIXED} />);

    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(container.querySelector('.dt-hex-viewer')?.textContent).toContain('00 FF 10 80 4A 6F 68 6E');
    expect(textBodies()).toEqual([RULE_BODY]);
    expect(screen.queryByRole('button', { name: 'Diff' })).toBeNull();
  });

  it('keeps form fields as their table, in a pane of its own beside the rule’s body', () => {
    const har: InspectorHarEntry = {
      ...makeHar(ADDRESS, { method: 'POST' }),
      request: {
        method: 'POST',
        url: ADDRESS,
        headers: [],
        queryString: [],
        postData: { mimeType: 'application/x-www-form-urlencoded', params: [{ name: 'buyer', value: 'John Doe' }] },
      },
    };
    const { container } = render(<PayloadView har={har} pendingOverride={FIXED} onOverrideRequestBody={vi.fn()} />);

    expect(line().textContent).toBe(APPLIES_NEXT);
    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(container.querySelector('.dt-payload-table--pane')?.textContent).toContain('John Doe');
    expect(textBodies()).toEqual([RULE_BODY]);
    expect(screen.queryByRole('button', { name: 'Diff' })).toBeNull();
    expect(screen.getByRole('button', { name: EDIT })).toBeTruthy();
  });

  it('keeps the notice of a body nothing kept, with the rule’s body beside it', () => {
    render(
      <PayloadView
        har={makeHar(ADDRESS, { method: 'POST' })}
        sentBody={{ requestId: 'r1', way: 'never-kept', mime: 'application/json' }}
        pendingOverride={FIXED}
      />,
    );

    expect(line().textContent).toBe(APPLIES_NEXT);
    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(screen.getByText('Request body not kept')).toBeTruthy();
    expect(textBodies()).toEqual([RULE_BODY]);
  });

  it.each([
    ['body-never-held', false],
    ['body-not-kept', false],
    ['page-gone', true],
  ] as const)('over that notice, a "Send again" that cannot for %s is said on the line: %s', (cannot, said) => {
    render(
      withReload(
        <PayloadView
          har={makeHar(ADDRESS, { method: 'POST' })}
          sentBody={{ requestId: 'r1', way: 'never-kept', mime: 'application/json' }}
          pendingOverride={FIXED}
          pendingLinks={{ sendAgain: { requestId: 'r1', cannot } }}
        />,
      ),
    );

    expect(line().textContent).toContain(APPLIES_NEXT);
    expect(line().querySelector('[data-testid="send-again-cannot"]') !== null).toBe(said);
    expect([...line().querySelectorAll('button')].map((each) => each.textContent)).toEqual(['Reload page']);
  });

  it('draws one pane and the create where no rule would meet the request', () => {
    render(<PayloadView har={posted()} onOverrideRequestBody={vi.fn()} />);

    expect(screen.queryByTestId('pending-override-line')).toBeNull();
    expect(captions()).toEqual([]);
    expect(textBodies()).toEqual([OWN_BODY]);
    expect(screen.getByRole('button', { name: CREATE })).toBeTruthy();
  });

  it('keeps the comparison of a rule that did fire, whatever would meet the request next', async () => {
    render(
      withReload(
        <PayloadView
          har={posted()}
          pendingOverride={FIXED}
          requestOverride={{
            ruleUid: 'B0',
            sent: { method: 'POST', body: { content: OWN_BODY, encoding: '' } },
            original: { method: 'POST', body: { content: '{"buyer":"Page"}', encoding: '' } },
          }}
        />,
      ),
    );

    await screen.findByTestId('diff');
    expect(screen.queryByTestId('pending-override-line')).toBeNull();
    expect(screen.getByTestId('diff-before').textContent).toBe('Original · page → server | {"buyer":"Page"}');
    expect(screen.getByTestId('diff-after').textContent).toBe(`Modified · page → Open Headers → server | ${OWN_BODY}`);
  });
});

describe('the Payload view with no entry: a request with no answer yet', () => {
  afterEach(() => unregisterCapability('readSentBody'));

  it('draws the body the host hands back, under the request’s own content type, with the override', async () => {
    registerCapability('readSentBody', async () => ({ ok: true, body: { content: OWN_BODY, encoding: '' } }));
    render(
      <TabDebugStandingContext.Provider value={{ keeping: 'debug-mode', debuggerSinceMs: 1_000 }}>
        <PayloadView
          har={null}
          sentBody={{ requestId: 'r1', way: 'ask', mime: 'application/json' }}
          onOverrideRequestBody={vi.fn()}
        />
      </TabDebugStandingContext.Provider>,
    );
    expect((await screen.findByTestId('text-body')).textContent).toBe(OWN_BODY);
    expect(screen.getByText('Request Body (application/json)')).toBeTruthy();
    expect(screen.queryByText('Query String Parameters')).toBeNull();
    expect(screen.getByRole('button', { name: 'Override request body' })).toBeTruthy();
  });

  it('draws the notice of a body never kept, with the way to Debug mode', () => {
    const control = <button type="button">Debug mode</button>;
    render(
      <TabDebugStandingContext.Provider value={{ keeping: 'nothing', control }}>
        <PayloadView har={null} sentBody={{ requestId: 'r1', way: 'never-kept', mime: 'application/json' }} />
      </TabDebugStandingContext.Provider>,
    );
    expect(screen.getByText('A request body is kept only with Debug mode on.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Debug mode' })).toBeTruthy();
  });
});
