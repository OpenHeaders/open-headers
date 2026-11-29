/**
 * The pages of a step's panel (the workflow runs plan, Decisions log,
 * S35, S39 and S41): Setup — what the step does, and what it keeps and
 * reads; Flow — when it runs; Settings — how often a call is sent again,
 * and how long one may take; Last run — what happened. A call has the
 * four; a listen, a send and a wait have no Settings.
 *
 * Also where an error of a step is shown: on a field of a section, and
 * so on that section's tab; in the list under the panel's head; or, for
 * the few the panel says in its own way, in neither.
 */

import {
  type DraftStep,
  isCallStep,
  isListenStep,
  type StructuralError,
  type StructuralIssue,
} from '@openheaders/core/live';
import type { MessageKey } from '@openheaders/i18n';

export type StepTab = 'setup' | 'flow' | 'settings' | 'last-run';

const CALL_TABS: readonly StepTab[] = ['setup', 'flow', 'settings', 'last-run'];
const SESSION_TABS: readonly StepTab[] = ['setup', 'flow', 'last-run'];

/** The tabs of a step's panel, in order. */
export function stepTabsOf(step: DraftStep): readonly StepTab[] {
  return isCallStep(step) ? CALL_TABS : SESSION_TABS;
}

/** The tab a step's panel is on while the view holds `held`: Setup where the step has no such tab. */
export function shownStepTab(step: DraftStep, held: StepTab): StepTab {
  return stepTabsOf(step).includes(held) ? held : 'setup';
}

export const STEP_TAB_WORD: Record<StepTab, MessageKey> = {
  setup: 'workbench.editors.live.panel.tabSetup',
  flow: 'workbench.editors.live.panel.tabFlow',
  settings: 'workbench.editors.live.panel.tabSettings',
  'last-run': 'workbench.editors.live.panel.tabLastRun',
};

/** The issues a section shows on a field of its own, by the tab the section is on. */
const TAB_OF_ISSUE: ReadonlyMap<StructuralIssue, StepTab> = new Map<StructuralIssue, StepTab>([
  // The step's name.
  ['duplicate-step-id', 'setup'],
  // Request, Success criteria.
  ['step-request-missing', 'setup'],
  ['criterion-invalid-regex', 'setup'],
  // Poll.
  ['poll-without-criteria', 'settings'],
  ['poll-exceeds-limit', 'settings'],
  // Connection, Send message, Expect message.
  ['listen-request-missing', 'setup'],
  ['session-step-unknown-listen', 'setup'],
  ['session-step-unreachable-listen', 'setup'],
  ['expect-unknown-trigger', 'setup'],
  ['expect-unreachable-trigger', 'setup'],
  ['expect-unarmed-trigger', 'setup'],
  ['expect-address-reads-trigger', 'setup'],
  // Depends on, Run condition, Priority.
  ['step-unknown-dep', 'flow'],
  ['depends-on-cycle', 'flow'],
  ['gate-unknown-stepid', 'flow'],
  ['gate-unreachable-stepid', 'flow'],
  ['gate-unknown-capture', 'flow'],
  ['gate-invalid-regex', 'flow'],
  ['priority-unknown-stepid', 'flow'],
  ['priority-unreachable-stepid', 'flow'],
  ['priority-unknown-capture', 'flow'],
]);

/** Said by the step's one sentence, or — a message not picked yet — by nothing. */
const UNLISTED_ISSUES: ReadonlySet<StructuralIssue> = new Set(['step-needs-update', 'send-without-message']);

/** The tab whose section shows the error on a field of its own — `null` where no section does. */
export function tabOfError(error: StructuralError, step: DraftStep): StepTab | null {
  // A row of Success criteria or of Match criteria.
  if (error.referencedCriterionUid !== undefined) return 'setup';
  // A listen that names no request yet has none that could be missing: its picker shows no error.
  if (error.issue === 'listen-request-missing' && isListenStep(step) && step.sessionRequestUid === '') return null;
  return TAB_OF_ISSUE.get(error.issue) ?? null;
}

/** The tabs that hold a section with an error. */
export function tabsWithErrors(errors: readonly StructuralError[], step: DraftStep): ReadonlySet<StepTab> {
  const tabs = new Set<StepTab>();
  for (const error of errors) {
    const tab = tabOfError(error, step);
    if (tab !== null) tabs.add(tab);
  }
  return tabs;
}

/** An error no field of the panel owns: the head lists it, whatever tab is open. */
export function isListedUnderHead(error: StructuralError): boolean {
  return (
    error.referencedCriterionUid === undefined && !TAB_OF_ISSUE.has(error.issue) && !UNLISTED_ISSUES.has(error.issue)
  );
}
