// @vitest-environment jsdom
/**
 * The comparison made ahead of time, on the Response and Preview tabs: a
 * request no response rule fired on, beside the body a live rule would
 * hand the page on the next one.
 *
 * Pins the line over it (the rule applies from the next request, with the
 * host's reload; then the lead to the request the rule did fire on), the
 * two captions and their order, the CTA that edits that rule in place of
 * making a second one, a script's side, and that a rule that DID fire keeps
 * its own comparison.
 */

import type { InspectorHarBody, ResponseRule } from '@openheaders/core/types';
import PreviewView from '@openheaders/ui/panel/components/detail/PreviewView';
import { ResponseBodyView } from '@openheaders/ui/panel/components/ResponseBodyView';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { PageReloadOfferContext } from '@openheaders/ui/panel/data/page-reload-offer';
import type { PendingResponseOverride } from '@openheaders/ui/panel/data/pending-response-override';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeHar, makeRow } from '../__factories__/lifecycle';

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

const ADDRESS = 'https://api.openheaders.io/v2/user';
const OWN_BODY = '{"name":"John Doe"}';
const RULE_BODY = '{"name":"Jane Doe"}';
const APPLIES_NEXT = 'The rule “Mock user” applies from the next request.';
const THIS_REQUEST = 'This request';
const NEXT_REQUEST = 'Next request · with the rule';

const rule: ResponseRule = {
  schemaVersion: 5,
  uid: 'R1',
  path: 'rules/API/Mock user',
  name: 'Mock user',
  enabled: true,
  published: true,
  type: 'response',
  conditions: [],
  action: {
    responseSource: 'mock',
    bodyType: 'static',
    responseBody: RULE_BODY,
    statusCode: 200,
    contentType: 'application/json',
    responseHeaders: {},
    resourceType: 'rest',
  },
};

const FIXED: PendingResponseOverride = {
  rule,
  body: { kind: 'fixed', state: { kind: 'text', content: RULE_BODY }, mime: 'application/json', size: 19 },
};
const SCRIPT: PendingResponseOverride = { rule, body: { kind: 'script' } };

const body = (content: string): InspectorHarBody => ({
  method: 'GET',
  url: ADDRESS,
  startedDateTime: new Date(0).toISOString(),
  content,
  encoding: '',
});

/** A finished request with its own JSON body. */
const answered = (): InspectorRowWithFires =>
  makeRow({
    url: ADDRESS,
    completedAtMs: 1_005,
    statusCode: 200,
    harOverrides: { mimeType: 'application/json' },
    harBodyByHop: [body(OWN_BODY)],
  });

/** A finished request whose content nothing kept. */
const unkept = (): InspectorRowWithFires =>
  makeRow({
    url: ADDRESS,
    completedAtMs: 1_005,
    statusCode: 200,
    har: [{ ...makeHar(ADDRESS), _ohEntrySource: 'webrequest-partial', _ohBodyUnavailable: true, _ohFeedClosed: true }],
  });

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

describe('the Response tab, for a request a live response rule would meet next time', () => {
  it('sets the rule’s whole body beside the request’s own, under the line and the host’s reload', () => {
    render(withReload(<ResponseBodyView row={answered()} bodyOnDemand pendingOverride={FIXED} />));

    expect(line().textContent).toContain(APPLIES_NEXT);
    expect(line().querySelectorAll('button')).toHaveLength(1);
    expect(line().querySelector('button')?.textContent).toBe('Reload page');
    expect(screen.queryByTestId('diff')).toBeNull();
    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(textBodies()).toEqual([OWN_BODY, RULE_BODY]);
  });

  it('offers the request’s own "Send again" before the reload, which stands plain beside it', () => {
    render(
      withReload(
        <ResponseBodyView
          row={answered()}
          bodyOnDemand
          pendingOverride={FIXED}
          pendingLinks={{ sendAgain: { requestId: 'r1' } }}
        />,
      ),
    );

    const buttons = [...line().querySelectorAll('button')];
    expect(buttons.map((each) => each.textContent)).toEqual(['Send again', 'Reload page']);
    expect(buttons[0].className).toContain('dt-btn-primary');
    expect(buttons[1].className).not.toContain('dt-btn-primary');
  });

  it('says why in the button’s place where the request cannot be sent again', () => {
    render(
      withReload(
        <ResponseBodyView
          row={answered()}
          bodyOnDemand
          pendingOverride={FIXED}
          pendingLinks={{ sendAgain: { requestId: 'r1', cannot: 'page-gone' } }}
        />,
      ),
    );

    expect(line().textContent).toContain('The page that made this request is gone, so it cannot be sent again.');
    expect([...line().querySelectorAll('button')].map((each) => each.textContent)).toEqual(['Reload page']);
  });

  it('as a diff, reads from the request’s own body to the rule’s', async () => {
    render(<ResponseBodyView row={answered()} bodyOnDemand pendingOverride={FIXED} />);

    fireEvent.click(screen.getByRole('button', { name: 'Diff' }));
    await screen.findByTestId('diff');
    expect(line().textContent).toBe(APPLIES_NEXT);
    expect(screen.getByTestId('diff-before').textContent).toBe(`${THIS_REQUEST} | ${OWN_BODY}`);
    expect(screen.getByTestId('diff-after').textContent).toBe(`${NEXT_REQUEST} | ${RULE_BODY}`);
  });

  it('says the line alone on a host that cannot load the page again', () => {
    render(<ResponseBodyView row={answered()} bodyOnDemand pendingOverride={FIXED} />);

    expect(line().textContent).toBe(APPLIES_NEXT);
    expect(line().querySelector('button')).toBeNull();
  });

  it('edits that rule from the button under the pane, where a create was handed in too', () => {
    const buildOverrideDraft = vi.fn();
    render(
      <ResponseBodyView
        row={answered()}
        bodyOnDemand
        pendingOverride={FIXED}
        buildOverrideDraft={buildOverrideDraft}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Override Response' })).toBeNull();
    const edit = screen.getByRole('button', { name: 'Edit override' });
    expect(edit.getAttribute('title')).toBe('Edit the rule that applies from the next request');
    fireEvent.click(edit);
    expect(openPopover).toHaveBeenCalledWith({ anchorEl: edit, rule }, { pinned: true });
    expect(buildOverrideDraft).not.toHaveBeenCalled();
  });

  it('once the page has made the request again with the rule applied, leads to that request', () => {
    const onOpenNewerRequest = vi.fn();
    render(
      withReload(
        <ResponseBodyView
          row={answered()}
          bodyOnDemand
          pendingOverride={FIXED}
          pendingLinks={{ onOpenNewerRequest }}
        />,
      ),
    );

    expect(line().textContent).toContain('The page has made this request again, with the rule applied.');
    expect(line().textContent).not.toContain(APPLIES_NEXT);
    expect(line().querySelectorAll('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Open the newer request' }));
    expect(onOpenNewerRequest).toHaveBeenCalledTimes(1);
  });

  it('says so where that later request shares the path alone', () => {
    render(
      <ResponseBodyView
        row={answered()}
        bodyOnDemand
        pendingOverride={FIXED}
        pendingLinks={{ onOpenNewerRequest: () => {}, newerQueryDiffers: true }}
      />,
    );

    expect(line().textContent).toContain('A newer request to this path, with a different query, has the rule applied.');
  });

  it('sets a script’s side beside the request’s own body, as worked out when the request runs', () => {
    render(<ResponseBodyView row={answered()} bodyOnDemand pendingOverride={SCRIPT} />);

    expect(line().textContent).toBe(APPLIES_NEXT);
    expect(screen.queryByTestId('diff')).toBeNull();
    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(textBodies()).toEqual([OWN_BODY]);
    expect(screen.queryByRole('button', { name: 'Diff' })).toBeNull();
    expect(screen.getByText('Worked out when the request runs')).toBeTruthy();
    expect(
      screen.getByText('This rule builds its response with a script, so it cannot be shown ahead of time.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit override' })).toBeTruthy();
  });

  it('keeps the notice of a request whose content nothing kept, with the rule’s body beside it', () => {
    render(<ResponseBodyView row={unkept()} bodyOnDemand={false} pendingOverride={FIXED} />);

    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(screen.getByText('Response body not available')).toBeTruthy();
    expect(textBodies()).toEqual([RULE_BODY]);
  });

  it('draws one pane and the create where no rule would meet the request', () => {
    render(<ResponseBodyView row={answered()} bodyOnDemand buildOverrideDraft={vi.fn()} />);

    expect(screen.queryByTestId('pending-override-line')).toBeNull();
    expect(captions()).toEqual([]);
    expect(screen.getByRole('button', { name: 'Override Response' })).toBeTruthy();
  });

  it('keeps the comparison of a rule that did fire, whatever would meet the request next', async () => {
    const row = answered();
    const fired: InspectorRowWithFires = {
      ...row,
      lifecycle: {
        ...row.lifecycle,
        responseOverride: {
          ruleUid: 'R0',
          served: { statusCode: 200, body: { content: '{"name":"Served"}', encoding: '' } },
          original: { statusCode: 200, body: { content: OWN_BODY, encoding: '' } },
        },
      },
    };
    render(withReload(<ResponseBodyView row={fired} bodyOnDemand pendingOverride={FIXED} />));

    await screen.findByTestId('diff');
    expect(screen.queryByTestId('pending-override-line')).toBeNull();
    expect(screen.getByTestId('diff-before').textContent).toBe(`Original · server → page | ${OWN_BODY}`);
    expect(screen.getByTestId('diff-after').textContent).toBe(
      'Modified · server → Open Headers → page | {"name":"Served"}',
    );
  });
});

describe('the Preview tab, for a request a live response rule would meet next time', () => {
  it('sets the rule’s body beside the request’s own, under the same line and button', () => {
    render(withReload(<PreviewView row={answered()} bodyOnDemand pendingOverride={FIXED} />));

    expect(line().textContent).toContain(APPLIES_NEXT);
    expect(line().querySelector('button')?.textContent).toBe('Reload page');
    expect(captions()).toEqual([THIS_REQUEST, NEXT_REQUEST]);
    expect(screen.getByText('"John Doe"')).toBeTruthy();
    expect(screen.getByText('"Jane Doe"')).toBeTruthy();
    const edit = screen.getByRole('button', { name: 'Edit override' });
    fireEvent.click(edit);
    expect(openPopover).toHaveBeenCalledWith({ anchorEl: edit, rule }, { pinned: true });
  });

  it('leads to the request the rule fired on, and says a script’s side cannot be shown yet', () => {
    const onOpenNewerRequest = vi.fn();
    render(
      <PreviewView row={answered()} bodyOnDemand pendingOverride={SCRIPT} pendingLinks={{ onOpenNewerRequest }} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open the newer request' }));
    expect(onOpenNewerRequest).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Worked out when the request runs')).toBeTruthy();
    expect(screen.getByText('"John Doe"')).toBeTruthy();
  });

  it('draws one pane where no rule would meet the request', () => {
    render(<PreviewView row={answered()} bodyOnDemand buildOverrideDraft={vi.fn()} />);

    expect(screen.queryByTestId('pending-override-line')).toBeNull();
    expect(captions()).toEqual([]);
    expect(screen.getByRole('button', { name: 'Override Response' })).toBeTruthy();
  });
});
