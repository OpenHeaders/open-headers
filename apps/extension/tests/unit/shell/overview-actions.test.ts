/**
 * What the shell hands a container's Overview — its rows' openers for
 * everyone, and a create only where the person may make the thing there.
 *
 * Pins, for a person who only reads, one who holds every act and one who
 * holds one family's creates alone:
 *   - a rule container's Overview is handed Add Rule's opener where a
 *     rule may be made, and none otherwise;
 *   - a request container's Overview is handed a create for every
 *     request kind where a request may be made, and none of any kind
 *     otherwise; its "Create Workflow…" follows the workflow act alone;
 *   - each family follows its own acts, and the rows' openers are handed
 *     in whoever looks.
 */

import {
  type RequestOverviewOpeners,
  type RuleOverviewOpeners,
  requestOverviewActions,
  ruleOverviewActions,
} from '@openheaders/ui/workbench/components/shell/overview-actions';
import { createOffersOf } from '@openheaders/ui/workbench/offers/create-offers';
import { describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';

const A_PERSON_WHO_MAKES_RULES_ALONE = aPersonWhoHolds(['workspace:read', 'rule:create', 'rule:update']);
const A_PERSON_WHO_MAKES_REQUESTS_ALONE = aPersonWhoHolds(['workspace:read', 'request:create', 'request:update']);

function ruleOpeners(): RuleOverviewOpeners {
  return { openEditTab: vi.fn(), openCreateTab: vi.fn(), openFolderOverview: vi.fn() };
}

function requestOpeners(): RequestOverviewOpeners {
  return {
    openRequestEditTab: vi.fn(),
    openGrpcRequestEditTab: vi.fn(),
    openWebSocketRequestEditTab: vi.fn(),
    openMqttRequestEditTab: vi.fn(),
    openGraphqlRequestEditTab: vi.fn(),
    openCreateRequestTab: vi.fn(),
    openCreateGrpcRequestTab: vi.fn(),
    openCreateWebSocketRequestTab: vi.fn(),
    openCreateMqttRequestTab: vi.fn(),
    openCreateGraphqlRequestTab: vi.fn(),
    openRequestFolderOverview: vi.fn(),
    openCreateLiveWorkflow: vi.fn(),
  };
}

describe("a rule container's Overview", () => {
  it('is handed no create for a person who only reads, and its rows still open', () => {
    const openers = ruleOpeners();
    const actions = ruleOverviewActions(openers, createOffersOf(A_PERSON_WHO_ONLY_READS));

    expect(actions.onCreateRule).toBeUndefined();
    expect(actions.onSelectRule).toBe(openers.openEditTab);
    expect(actions.onOpenFolderOverview).toBe(openers.openFolderOverview);
  });

  it("is handed Add Rule's opener for a person who holds every act", () => {
    const openers = ruleOpeners();
    const actions = ruleOverviewActions(openers, createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));

    expect(actions.onCreateRule).toBe(openers.openCreateTab);
  });

  it('follows the rule acts alone: a person who may make requests and no rule is handed none', () => {
    const forRequests = ruleOverviewActions(ruleOpeners(), createOffersOf(A_PERSON_WHO_MAKES_REQUESTS_ALONE));
    const forRules = ruleOverviewActions(ruleOpeners(), createOffersOf(A_PERSON_WHO_MAKES_RULES_ALONE));

    expect(forRequests.onCreateRule).toBeUndefined();
    expect(forRules.onCreateRule).toBeDefined();
  });

  it('may add a folder where a rule folder may be made, and not for a person who only reads or makes requests', () => {
    const forEverything = ruleOverviewActions(ruleOpeners(), createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
    const forRules = ruleOverviewActions(ruleOpeners(), createOffersOf(A_PERSON_WHO_MAKES_RULES_ALONE));
    const forReading = ruleOverviewActions(ruleOpeners(), createOffersOf(A_PERSON_WHO_ONLY_READS));
    const forRequests = ruleOverviewActions(ruleOpeners(), createOffersOf(A_PERSON_WHO_MAKES_REQUESTS_ALONE));

    expect(forEverything.mayAddFolder).toBe(true);
    expect(forRules.mayAddFolder).toBe(true);
    expect(forReading.mayAddFolder).toBeUndefined();
    expect(forRequests.mayAddFolder).toBeUndefined();
  });
});

describe("a request container's Overview", () => {
  it('is handed no create of any kind for a person who only reads, and its rows still open', () => {
    const openers = requestOpeners();
    const actions = requestOverviewActions(openers, createOffersOf(A_PERSON_WHO_ONLY_READS));

    expect(actions.onCreateRequest).toBeUndefined();
    expect(actions.onCreateGrpcRequest).toBeUndefined();
    expect(actions.onCreateWebSocketRequest).toBeUndefined();
    expect(actions.onCreateMqttRequest).toBeUndefined();
    expect(actions.onCreateGraphqlRequest).toBeUndefined();
    expect(actions.onSelectRequest).toBe(openers.openRequestEditTab);
    expect(actions.onSelectGrpcRequest).toBe(openers.openGrpcRequestEditTab);
    expect(actions.onSelectWebSocketRequest).toBe(openers.openWebSocketRequestEditTab);
    expect(actions.onSelectMqttRequest).toBe(openers.openMqttRequestEditTab);
    expect(actions.onSelectGraphqlRequest).toBe(openers.openGraphqlRequestEditTab);
    expect(actions.onOpenFolderOverview).toBe(openers.openRequestFolderOverview);
  });

  it('is handed a create for each request kind for a person who holds every act', () => {
    const openers = requestOpeners();
    const actions = requestOverviewActions(openers, createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));

    expect(actions.onCreateRequest).toBe(openers.openCreateRequestTab);
    expect(actions.onCreateGrpcRequest).toBe(openers.openCreateGrpcRequestTab);
    expect(actions.onCreateWebSocketRequest).toBe(openers.openCreateWebSocketRequestTab);
    expect(actions.onCreateMqttRequest).toBe(openers.openCreateMqttRequestTab);
    expect(actions.onCreateGraphqlRequest).toBe(openers.openCreateGraphqlRequestTab);
  });

  it('follows the request acts alone: a person who may make rules and no request is handed none', () => {
    const forRules = requestOverviewActions(requestOpeners(), createOffersOf(A_PERSON_WHO_MAKES_RULES_ALONE));
    const forRequests = requestOverviewActions(requestOpeners(), createOffersOf(A_PERSON_WHO_MAKES_REQUESTS_ALONE));

    expect(forRules.onCreateRequest).toBeUndefined();
    expect(forRequests.onCreateRequest).toBeDefined();
  });

  it('is handed “Create Workflow…” where a workflow may be made, whatever the request acts say', () => {
    const openers = requestOpeners();
    const forEverything = requestOverviewActions(openers, createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
    const forReading = requestOverviewActions(requestOpeners(), createOffersOf(A_PERSON_WHO_ONLY_READS));
    const forRequests = requestOverviewActions(requestOpeners(), createOffersOf(A_PERSON_WHO_MAKES_REQUESTS_ALONE));

    expect(forEverything.onCreateWorkflow).toBe(openers.openCreateLiveWorkflow);
    expect(forReading.onCreateWorkflow).toBeUndefined();
    expect(forRequests.onCreateWorkflow).toBeUndefined();
  });

  it('may add a folder where a request folder may be made, and not for a person who only reads or makes rules', () => {
    const forEverything = requestOverviewActions(requestOpeners(), createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
    const forRequests = requestOverviewActions(requestOpeners(), createOffersOf(A_PERSON_WHO_MAKES_REQUESTS_ALONE));
    const forReading = requestOverviewActions(requestOpeners(), createOffersOf(A_PERSON_WHO_ONLY_READS));
    const forRules = requestOverviewActions(requestOpeners(), createOffersOf(A_PERSON_WHO_MAKES_RULES_ALONE));

    expect(forEverything.mayAddFolder).toBe(true);
    expect(forRequests.mayAddFolder).toBe(true);
    expect(forReading.mayAddFolder).toBeUndefined();
    expect(forRules.mayAddFolder).toBeUndefined();
  });
});
