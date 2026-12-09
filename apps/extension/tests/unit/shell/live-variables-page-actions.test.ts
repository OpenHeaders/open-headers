/**
 * What the shell hands the Live Variables page — a row's openers for
 * everyone, and New's opener only where the person may make a live
 * variable.
 *
 * Pins, for a person who only reads, one who holds every act and one who
 * holds another family's creates alone:
 *   - the page is handed New's opener where a live variable may be made,
 *     and none otherwise;
 *   - it follows the live variable's own act, and a row's workflow and
 *     its binding open whoever looks.
 */

import {
  type LiveVariablesPageOpeners,
  liveVariablesPageActions,
} from '@openheaders/ui/workbench/components/shell/live-variables-page-actions';
import { createOffersOf } from '@openheaders/ui/workbench/offers/create-offers';
import { describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';

const A_PERSON_WHO_MAKES_RULES_ALONE = aPersonWhoHolds(['workspace:read', 'rule:create', 'rule:update']);
const A_PERSON_WHO_MAKES_LIVE_VARIABLES_ALONE = aPersonWhoHolds(['workspace:read', 'workflow:create']);

function pageOpeners(): LiveVariablesPageOpeners {
  return { openLiveWorkflowEdit: vi.fn(), openLiveVariableEdit: vi.fn(), openCreateLiveVariable: vi.fn() };
}

describe('the Live Variables page', () => {
  it('is handed no create for a person who only reads, and its rows still open', () => {
    const openers = pageOpeners();
    const actions = liveVariablesPageActions(openers, createOffersOf(A_PERSON_WHO_ONLY_READS));

    expect(actions.onCreateLiveVariable).toBeUndefined();
    expect(actions.onOpenWorkflow).toBe(openers.openLiveWorkflowEdit);
    expect(actions.onEditBinding).toBe(openers.openLiveVariableEdit);
  });

  it("is handed New's opener for a person who holds every act", () => {
    const openers = pageOpeners();
    const actions = liveVariablesPageActions(openers, createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));

    expect(actions.onCreateLiveVariable).toBe(openers.openCreateLiveVariable);
  });

  it("follows the live variable's act alone: a person who may make rules and no live variable is handed none", () => {
    const forRules = liveVariablesPageActions(pageOpeners(), createOffersOf(A_PERSON_WHO_MAKES_RULES_ALONE));
    const forLiveVariables = liveVariablesPageActions(
      pageOpeners(),
      createOffersOf(A_PERSON_WHO_MAKES_LIVE_VARIABLES_ALONE),
    );

    expect(forRules.onCreateLiveVariable).toBeUndefined();
    expect(forLiveVariables.onCreateLiveVariable).toBeDefined();
  });
});
