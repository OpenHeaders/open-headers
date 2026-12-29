// @vitest-environment jsdom
/**
 * The DevTools panel's roads to a new rule, by whether the person may
 * make one — every control of a request's tab and of a request row's
 * menu that opens a create or hands a new rule to the workbench.
 *
 * Pins, for each road:
 *   - drawn under no provider, and for who may make a rule, it is there;
 *   - for who may not, it is not drawn;
 *   - what opens a rule that exists, hands the request to the API client
 *     or writes the browser's own cookie jar stays for everyone.
 * And a card, a header section and a cookie section handed no handler
 * draw no control of theirs.
 */

import '@openheaders/ui/workbench/settings/schema';
import type { RequestLifecycle, StreamMessage } from '@openheaders/core/request-lifecycle';
import type { Rule, SseRule, WsRule } from '@openheaders/core/types';
import CookiesView from '@openheaders/ui/panel/components/detail/CookiesView';
import { CookieInsightCard } from '@openheaders/ui/panel/components/detail/cookies/CookieInsightCard';
import EventStreamView from '@openheaders/ui/panel/components/detail/EventStreamView';
import { HeadersView } from '@openheaders/ui/panel/components/detail/HeadersView';
import { InsightCard } from '@openheaders/ui/panel/components/detail/headers/InsightCard';
import MessagesView from '@openheaders/ui/panel/components/detail/MessagesView';
import { InspectorDetailContent } from '@openheaders/ui/panel/components/InspectorDetailContent';
import { RequestContextMenu } from '@openheaders/ui/panel/components/traffic/RequestContextMenu';
import type { AnnotatedHeader } from '@openheaders/ui/panel/data/headers/header-attribution';
import type { DetailSection } from '@openheaders/ui/panel/data/inspector-tab';
import { PanelOffersProvider } from '@openheaders/ui/panel/offers/PanelOffersContext';
import type { PanelOffers } from '@openheaders/ui/panel/offers/panel-offers';
import { cleanup, render, screen } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeFire, makeLifecycle, makeRow } from '../__factories__/lifecycle';
// The views' menus and measured heads ask for a ResizeObserver jsdom lacks.
import '../helpers/resize-observer';

interface HandedToASection {
  onOverrideRequestBody?: unknown;
  onOverrideQueryParams?: unknown;
  buildOverrideDraft?: unknown;
}

const { mockHandOffRule, mockHandOffRequest, handed } = vi.hoisted(() => {
  /** What the request's detail last handed each section that draws its create from a handler. */
  const handed: {
    payload: HandedToASection | null;
    preview: HandedToASection | null;
    response: HandedToASection | null;
  } = { payload: null, preview: null, response: null };
  return { mockHandOffRule: vi.fn(), mockHandOffRequest: vi.fn(), handed };
});

vi.mock('@openheaders/ui/panel/data/rule-create/rule-draft-bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/panel/data/rule-create/rule-draft-bridge')>()),
  handOffRuleDraft: mockHandOffRule,
}));
vi.mock('@openheaders/ui/panel/data/api-request-handoff', () => ({ handOffApiRequestSeed: mockHandOffRequest }));
vi.mock('@openheaders/ui/shared/hooks/readers/useRules', () => ({
  useRules: () => ({ rules: [], localCollections: [], localCollectionTrees: [] }),
}));
// No variable is asked about here: every text resolves to itself.
vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolver: () => ({ resolveTemplate: (text: string) => ({ result: text, errors: [] }) }),
}));
// Monaco is out of scope in jsdom.
vi.mock('@openheaders/ui/panel/components/detail/CodeViewer', () => ({
  default: ({ value }: { value: string }) => <pre data-testid="code">{value}</pre>,
}));
// Each of the three sections is its own; its stand-in keeps what the detail hands it.
vi.mock('@openheaders/ui/panel/components/detail/PayloadView', () => ({
  default: (props: HandedToASection) => {
    handed.payload = props;
    return null;
  },
}));
vi.mock('@openheaders/ui/panel/components/detail/PreviewView', () => ({
  default: (props: HandedToASection) => {
    handed.preview = props;
    return null;
  },
}));
vi.mock('@openheaders/ui/panel/components/ResponseBodyView', () => ({
  ResponseBodyView: (props: HandedToASection) => {
    handed.response = props;
    return null;
  },
}));

const NOTHING: PanelOffers = {
  importDoor: false,
  createEnvironment: false,
  switchRule: false,
  createRule: false,
  addToMock: false,
};
const A_NEW_RULE_ALONE: PanelOffers = { ...NOTHING, createRule: true };

/** Who looks at the panel: nobody's answers handed in, a read-only member's, or a rule maker's. */
const LOOKERS: ReadonlyArray<readonly [string, PanelOffers | undefined, boolean]> = [
  ['drawn under no provider', undefined, true],
  ['for who may make a rule and nothing else', A_NEW_RULE_ALONE, true],
  ['for a read-only member', NOTHING, false],
];

function draw(control: React.ReactNode, offers?: PanelOffers) {
  return render(<App>{offers ? <PanelOffersProvider offers={offers}>{control}</PanelOffersProvider> : control}</App>);
}

const buttonsSaying = (text: string, scope: ParentNode = document): HTMLElement[] =>
  [...scope.querySelectorAll<HTMLElement>('button')].filter((each) => each.textContent?.trim() === text);

beforeEach(() => {
  handed.payload = null;
  handed.preview = null;
  handed.response = null;
  mockHandOffRule.mockResolvedValue(undefined);
  mockHandOffRequest.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('a card handed no handler draws no control of its own', () => {
  it('the Headers tab’s card', () => {
    const insight = {
      id: 'missing-header',
      severity: 'warn' as const,
      title: 'No cache policy',
      action: {
        kind: 'add-header' as const,
        direction: 'response' as const,
        headerName: 'Cache-Control',
        label: 'Add it',
      },
    };
    const onAction = vi.fn();

    const { rerender } = render(<InsightCard insight={insight} />);
    expect(screen.getByText('No cache policy')).toBeTruthy();
    expect(buttonsSaying('Add it')).toEqual([]);

    rerender(<InsightCard insight={insight} onAction={onAction} />);
    buttonsSaying('Add it')[0].click();
    expect(onAction).toHaveBeenCalledWith(insight.action, expect.any(HTMLElement));
  });

  it('the Cookies tab’s card', () => {
    const insight = {
      id: 'dropped-cookie',
      severity: 'warn' as const,
      title: 'A cookie was dropped',
      cookieNames: ['session'],
      action: { kind: 'override-set-cookie' as const, cookieName: 'session', label: 'Override it' },
    };
    const onAction = vi.fn();

    const { rerender } = render(<CookieInsightCard insight={insight} />);
    expect(screen.getByText('A cookie was dropped')).toBeTruthy();
    expect(buttonsSaying('Override it')).toEqual([]);

    rerender(<CookieInsightCard insight={insight} onAction={onAction} />);
    buttonsSaying('Override it')[0].click();
    expect(onAction).toHaveBeenCalledWith(insight.action, expect.any(HTMLElement));
  });
});

describe("a request row's menu, by whether the person may make a rule", () => {
  function openMenu(offers?: PanelOffers): void {
    const row = makeRow({ url: 'https://api.openheaders.io/users' });
    draw(
      <RequestContextMenu
        state={{ x: 10, y: 10, requestId: row.lifecycle.requestId }}
        row={row}
        allRows={[row]}
        pages={[]}
        onClose={() => {}}
        onAskSendAgain={() => {}}
        onCopyAsHar={() => {}}
        onSaveAsHar={() => {}}
        onSaveAllAsHar={() => {}}
        onCopyAllAsHar={() => {}}
      />,
      offers,
    );
  }

  it.each(LOOKERS)('%s: "Block requests" is there only where a rule may be made', (_who, offers, mayCreate) => {
    openMenu(offers);

    expect(screen.queryAllByText(/^Block requests/).length).toBe(mayCreate ? 1 : 0);
    expect(screen.getByText('Copy ▸')).toBeTruthy();
  });

  it('hands the request to the API client for a read-only member too', () => {
    openMenu(NOTHING);

    buttonsSaying('Create API request')[0].click();

    expect(mockHandOffRequest).toHaveBeenCalledTimes(1);
  });
});

describe('the Messages tab, by whether the person may make a rule', () => {
  const frame: StreamMessage = { kind: 'ws', type: 'receive', atMs: 1_000, opcode: 1, mask: false, data: 'hello' };
  const socket = (): RequestLifecycle =>
    makeLifecycle({ url: 'wss://openheaders.io/live', resourceType: 'websocket', statusCode: 101, messages: [frame] });
  const rule: WsRule = {
    schemaVersion: 5,
    uid: 'ws1',
    type: 'ws',
    name: 'Team frames',
    enabled: true,
    published: true,
    path: 'rules/Team/Team frames',
    conditions: [],
    action: { operation: 'modify', direction: 'receive', payload: 'bye' },
  };

  function open(offers?: PanelOffers, rules: readonly Rule[] = []) {
    const rulesByUid = new Map(rules.map((each) => [each.uid, each]));
    const fires = rules.map((each) => makeFire(each.uid, { pattern: 'wss://openheaders.io/*' }));
    return draw(
      <MessagesView lifecycle={socket()} har={null} source="cdp" fires={fires} rulesByUid={rulesByUid} />,
      offers,
    );
  }

  it.each(LOOKERS)(
    '%s: the toolbar’s and the row’s create are there only where a rule may be made',
    (_who, offers, mayCreate) => {
      open(offers);

      expect(screen.getByText('hello')).toBeTruthy();
      expect(buttonsSaying('Override message').length).toBe(mayCreate ? 1 : 0);
      expect(buttonsSaying('Override').length).toBe(mayCreate ? 1 : 0);
    },
  );

  it('keeps "Edit rule" on a frame a rule accounts for, for a read-only member', () => {
    open(NOTHING, [rule]);

    expect(buttonsSaying('Edit rule').length).toBe(1);
    expect(buttonsSaying('Override')).toEqual([]);
    expect(buttonsSaying('Override message')).toEqual([]);
  });
});

describe('the Event Stream tab, by whether the person may make a rule', () => {
  const event: StreamMessage = { kind: 'sse', atMs: 1_000, eventName: 'message', eventId: '', data: 'payload' };
  const stream = (): RequestLifecycle =>
    makeLifecycle({ url: 'https://openheaders.io/events', resourceType: 'eventsource', messages: [event] });
  const rule: SseRule = {
    schemaVersion: 5,
    uid: 'sse1',
    type: 'sse',
    name: 'Team events',
    enabled: true,
    published: true,
    path: 'rules/Team/Team events',
    conditions: [],
    action: { operation: 'modify', payload: 'other' },
  };

  function open(offers?: PanelOffers, rules: readonly Rule[] = []) {
    const rulesByUid = new Map(rules.map((each) => [each.uid, each]));
    const fires = rules.map((each) => makeFire(each.uid, { pattern: 'https://openheaders.io/*' }));
    return draw(<EventStreamView lifecycle={stream()} source="cdp" fires={fires} rulesByUid={rulesByUid} />, offers);
  }

  it.each(LOOKERS)(
    '%s: the toolbar’s and the row’s create are there only where a rule may be made',
    (_who, offers, mayCreate) => {
      open(offers);

      expect(screen.getByText('payload')).toBeTruthy();
      expect(buttonsSaying('Override event').length).toBe(mayCreate ? 1 : 0);
      expect(buttonsSaying('Override').length).toBe(mayCreate ? 1 : 0);
    },
  );

  it('keeps "Edit rule" on an event a rule accounts for, for a read-only member', () => {
    open(NOTHING, [rule]);

    expect(buttonsSaying('Edit rule').length).toBe(1);
    expect(buttonsSaying('Override')).toEqual([]);
    expect(buttonsSaying('Override event')).toEqual([]);
  });
});

describe('the Headers tab, by whether the person may make a rule', () => {
  const server = (name: string, value: string): AnnotatedHeader => ({ name, value, attribution: { kind: 'server' } });
  const handlers = {
    onOverrideHeader: vi.fn(),
    onCreateRedirect: vi.fn(),
    onCreateReplaceHost: vi.fn(),
    onCreateLocalhost: vi.fn(),
    onOverrideQueryParams: vi.fn(),
    onCreateDelay: vi.fn(),
    onCreateCancel: vi.fn(),
    onShowMatchedRules: vi.fn(),
  };

  function open(offers?: PanelOffers) {
    return draw(
      <HeadersView
        row={makeRow({ url: 'https://api.openheaders.io/users', statusCode: 200 })}
        requestHeaders={[server('Accept', 'application/json')]}
        responseHeaders={[server('Content-Type', 'application/json'), server('X-Team', 'one')]}
        rowAnnotations={[]}
        provisionalRequestHeaders={false}
        rulesByUid={new Map()}
        collectionIdFor={() => undefined}
        {...handlers}
      />,
      offers,
    );
  }

  it.each(LOOKERS)(
    '%s: the create row, "+ Add Header" and each row’s Override are there only where a rule may be made',
    (_who, offers, mayCreate) => {
      const { container } = open(offers);

      expect(screen.getByText('X-Team')).toBeTruthy();
      expect(container.querySelectorAll('.dt-header-general-ctas').length).toBe(mayCreate ? 1 : 0);
      expect(buttonsSaying('Override query params').length).toBe(mayCreate ? 1 : 0);
      expect(buttonsSaying('+ Add Header').length).toBe(mayCreate ? 2 : 0);
      expect(buttonsSaying('Override').length).toBe(mayCreate ? 3 : 0);
    },
  );

  it('opens a header’s create from "+ Add Header" and from a row’s Override, for who may make a rule', () => {
    open(A_NEW_RULE_ALONE);

    buttonsSaying('+ Add Header')[0].click();
    expect(handlers.onOverrideHeader).toHaveBeenLastCalledWith('response', '', '', expect.any(HTMLElement));
    buttonsSaying('Override')[2].click();
    expect(handlers.onOverrideHeader).toHaveBeenLastCalledWith(
      'request',
      'Accept',
      'application/json',
      expect.any(HTMLElement),
    );
  });
});

describe('the Cookies tab, by whether the person may make a rule', () => {
  const onOverrideHeader = vi.fn();

  function open(offers?: PanelOffers) {
    const row = makeRow({
      url: 'https://api.openheaders.io/users',
      harOverrides: {
        requestHeaders: [{ name: 'Cookie', value: 'session=abc' }],
        responseHeaders: [{ name: 'Set-Cookie', value: 'theme=dark; Path=/' }],
      },
    });
    const har = row.lifecycle.har[0];
    if (har?.request) har.request.cookies = [{ name: 'session', value: 'abc' }];
    return draw(
      <CookiesView row={row} pageOrigin="https://api.openheaders.io" onOverrideHeader={onOverrideHeader} />,
      offers,
    );
  }

  it.each(LOOKERS)(
    '%s: the override menu and each row’s Override are there only where a rule may be made',
    (_who, offers, mayCreate) => {
      const { container } = open(offers);

      const rows = container.querySelectorAll('.dt-cookie-row').length;
      expect(rows).toBeGreaterThan(0);
      expect(
        container.querySelectorAll('[title="Create a rule that changes the cookies on matching requests"]').length,
      ).toBe(mayCreate ? 1 : 0);
      expect(buttonsSaying('Override').length).toBe(mayCreate ? rows : 0);
    },
  );
});

describe("a request's detail, by whether the person may make a rule", () => {
  function open(section: DetailSection, offers?: PanelOffers): void {
    const row = makeRow({
      url: 'https://api.openheaders.io/users?page=2',
      method: 'POST',
      harOverrides: { postDataText: '{"name":"John Doe"}', postDataMime: 'application/json' },
    });
    const har = row.lifecycle.har[0];
    if (har?.request) har.request.queryString = [{ name: 'page', value: '2' }];
    draw(
      <InspectorDetailContent
        row={row}
        rulesByUid={new Map()}
        pages={[]}
        getInitiatorChildren={() => []}
        getConnectionReuse={() => ({ reused: false, connectionId: null, openedBy: null })}
        getRepeatStats={() => null}
        baselineMs={null}
        pageOrigin="https://api.openheaders.io"
        getRowByUrl={() => null}
        cacheBypassEnabled={false}
        liveRulesMode={false}
        activeSection={section}
        onSectionChange={() => {}}
        source="cdp"
        requestResponseBody={() => {}}
        onShowMatchedRules={() => {}}
      />,
      offers,
    );
  }

  it.each(LOOKERS)(
    '%s: the Payload tab is handed its two creates only where a rule may be made',
    (_who, offers, mayCreate) => {
      open('payload', offers);

      expect(handed.payload).not.toBeNull();
      expect(typeof handed.payload?.onOverrideRequestBody).toBe(mayCreate ? 'function' : 'undefined');
      expect(typeof handed.payload?.onOverrideQueryParams).toBe(mayCreate ? 'function' : 'undefined');
    },
  );

  it.each(LOOKERS)(
    '%s: the Preview tab is handed its create only where a rule may be made',
    (_who, offers, mayCreate) => {
      open('preview', offers);

      expect(handed.preview).not.toBeNull();
      expect(typeof handed.preview?.buildOverrideDraft).toBe(mayCreate ? 'function' : 'undefined');
    },
  );

  it.each(LOOKERS)(
    '%s: the Response tab is handed its create only where a rule may be made',
    (_who, offers, mayCreate) => {
      open('response', offers);

      expect(handed.response).not.toBeNull();
      expect(typeof handed.response?.buildOverrideDraft).toBe(mayCreate ? 'function' : 'undefined');
    },
  );

  it.each(['headers', 'payload', 'preview', 'response'] as const)(
    'on the %s section, the row of sections hands the request to the API client for a read-only member too',
    (section) => {
      open(section, NOTHING);

      buttonsSaying('Create API request')[0].click();

      expect(mockHandOffRequest).toHaveBeenCalledTimes(1);
    },
  );
});
