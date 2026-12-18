/**
 * The rule engine and the hold a rule takes on the headers the browser
 * gives a listener only on request: taken when a rule that reads
 * `Set-Cookie` goes live, given back when none is, kept as it stands when
 * an apply fails.
 */

import type { HeaderRule, Rule, RuleCondition } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/browser-api', () => ({
  isChrome: true,
  isEdge: false,
  declarativeNetRequest: {
    getDynamicRules: vi.fn(() => Promise.resolve([])),
    updateDynamicRules: vi.fn(() => Promise.resolve()),
    getSessionRules: vi.fn(() => Promise.resolve([])),
    updateSessionRules: vi.fn(() => Promise.resolve()),
  },
  storage: { sync: { get: vi.fn((_k: string[], cb: (r: Record<string, unknown>) => void) => cb({})) } },
}));

vi.mock('@utils/messaging', () => ({
  sendMessageWithCallback: vi.fn(),
}));

vi.mock('@openheaders/ui/workbench/settings/store', () => ({
  get: vi.fn((key: string) => {
    switch (key) {
      case 'rulesEngine.maxActiveRules':
        return 5000;
      case 'rulesEngine.warnOnLargeRuleSets':
        return false;
      case 'rulesEngine.largeRuleSetThreshold':
        return 4000;
      default:
        return undefined;
    }
  }),
}));

vi.mock('@utils/logger', () => ({
  logger: {
    info: vi.fn(),
    debug: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@openheaders/oracle/entity/pause-markers-store', () => ({
  getPausedUids: vi.fn(() => new Set<string>()),
  applyExternalSnapshot: vi.fn(),
}));

vi.mock('@/background/modules/rules/rule-state-observer', () => ({
  observeRuleState: vi.fn(),
}));

vi.mock('@openheaders/oracle/rule-engine/variables-resolver', () => ({
  resolveRulesForCompile: vi.fn((rules: Rule[]) => rules),
  getLastAggregatedResolutionErrors: vi.fn(() => []),
  getLastResolutionErrors: vi.fn(() => new Map<string, unknown>()),
  getUnresolvableRuleUids: vi.fn(() => new Set<string>()),
  computeRuleLiveBypass: vi.fn(() => new Set<string>()),
  kickSyncWarmRefreshes: vi.fn(async () => {}),
}));

vi.mock('@/background/modules/observability-log', () => ({
  recordLog: vi.fn(),
}));

vi.mock('@openheaders/oracle/entity/rule-store', () => ({
  getRules: vi.fn(() => []),
}));

// Mirrors the real return for the rules used here: plain override header
// rules install no in-page artifact, so the contribution is empty.
vi.mock('@/background/inject-manager', () => ({
  updateScriptableRules: vi.fn(() => new Set<string>()),
}));

import { declarativeNetRequest } from '@utils/browser-api';
import { HeaderOptInDemand } from '@/background/correlator-host/header-opt-in-demand';
import { applyAllRulesAsync, setRulesPaused, updateNetworkRules } from '@/background/dnr-manager';
import {
  __resetSetCookieConditionHoldForTests,
  registerSetCookieConditionHold,
} from '@/background/modules/rules/set-cookie-condition-hold';

const mockUpdateDynamicRules = declarativeNetRequest!.updateDynamicRules as ReturnType<typeof vi.fn>;

const HOST: RuleCondition = { uid: 'tcd00015', type: 'request-domains', values: ['*.openheaders.io'] };
const SET_COOKIE: RuleCondition = { uid: 'tcd00016', type: 'response-header', headerName: 'Set-Cookie', values: [] };

function makeHeaderRule(overrides: Partial<HeaderRule> = {}): HeaderRule {
  return {
    schemaVersion: 5,
    uid: 'r1a2b3c4',
    path: 'rules/test',
    name: 'Test Rule',
    type: 'header',
    enabled: true,
    published: true,
    conditions: [HOST],
    action: {
      requestHeaders: [
        { uid: 'thm00013', operation: 'override', headerName: 'Authorization', value: 'Bearer test-token' },
      ],
      responseHeaders: [],
    },
    ...overrides,
  };
}

/** A rule the browser can carry out under a reply-header condition: it changes the reply alone. */
function makeSetCookieRule(overrides: Partial<HeaderRule> = {}): HeaderRule {
  return makeHeaderRule({
    conditions: [HOST, SET_COOKIE],
    action: {
      requestHeaders: [],
      responseHeaders: [{ uid: 'thm00014', operation: 'override', headerName: 'X-Seen', value: '1' }],
    },
    ...overrides,
  });
}

async function rebuildWith(rules: Rule[]): Promise<void> {
  updateNetworkRules(rules);
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

describe('dnr-manager — the hold of a rule that reads Set-Cookie', () => {
  let demand: HeaderOptInDemand;

  beforeEach(() => {
    setRulesPaused(false);
    mockUpdateDynamicRules.mockResolvedValue(undefined);
    __resetSetCookieConditionHoldForTests();
    demand = new HeaderOptInDemand();
    registerSetCookieConditionHold(() => demand.hold('a rule that reads Set-Cookie'));
  });

  it('holds nothing for rules that read no Set-Cookie', async () => {
    await rebuildWith([makeHeaderRule({ uid: 'aa111111' })]);
    expect(demand.isHeld).toBe(false);
  });

  it('holds the headers once a rule that reads Set-Cookie is live', async () => {
    await rebuildWith([makeSetCookieRule({ uid: 'aa111111' })]);
    expect(demand.holders).toEqual(['a rule that reads Set-Cookie']);
  });

  it('holds nothing for such a rule that is disabled or not published', async () => {
    await rebuildWith([
      makeSetCookieRule({ uid: 'aa111111', enabled: false }),
      makeSetCookieRule({ uid: 'bb222222', published: false }),
    ]);
    expect(demand.isHeld).toBe(false);
  });

  it('gives them back when the rule is disabled', async () => {
    await rebuildWith([makeSetCookieRule({ uid: 'aa111111' })]);
    await rebuildWith([makeSetCookieRule({ uid: 'aa111111', enabled: false })]);
    expect(demand.isHeld).toBe(false);
  });

  it('gives them back while the engine is paused, and takes them again after', async () => {
    const { getRules } = await import('@openheaders/oracle/entity/rule-store');
    const rules = [makeSetCookieRule({ uid: 'aa111111' })];
    (getRules as unknown as ReturnType<typeof vi.fn>).mockReturnValue(rules);
    try {
      await applyAllRulesAsync();
      expect(demand.isHeld).toBe(true);
      setRulesPaused(true);
      await applyAllRulesAsync();
      expect(demand.isHeld).toBe(false);
      setRulesPaused(false);
      await applyAllRulesAsync();
      expect(demand.isHeld).toBe(true);
    } finally {
      (getRules as unknown as ReturnType<typeof vi.fn>).mockReturnValue([]);
    }
  });

  it('keeps the hold as it stands when the apply fails', async () => {
    await rebuildWith([makeSetCookieRule({ uid: 'aa111111' })]);
    mockUpdateDynamicRules.mockRejectedValueOnce(new Error('quota exceeded'));
    await rebuildWith([makeHeaderRule({ uid: 'bb222222' })]);
    expect(demand.isHeld).toBe(true);
  });
});
