import type { MessageKey } from '@openheaders/i18n';

export type OnboardingStepId = 'pin' | 'allow' | 'rules' | 'inspect' | 'requests' | 'workflows' | 'workspace';

export interface OnboardingStep {
  id: OnboardingStepId;
  /** The number the rail and the card's foot say; a follow-up keeps its step's. */
  number: number;
  /** A follow-up of the step before it: indented in the rail, with no number of its own. */
  followUp: boolean;
  nameKey: MessageKey;
}

/** The page's cards, in the order Next walks them. */
export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  { id: 'pin', number: 1, followUp: false, nameKey: 'onboarding.rail.pin' },
  { id: 'rules', number: 2, followUp: false, nameKey: 'workbench.toolWindows.httpRules' },
  { id: 'inspect', number: 2, followUp: true, nameKey: 'popup.home.inspect' },
  { id: 'requests', number: 3, followUp: false, nameKey: 'workbench.toolWindows.apiRequests' },
  { id: 'workflows', number: 3, followUp: true, nameKey: 'workbench.toolWindows.workflows' },
  { id: 'workspace', number: 4, followUp: false, nameKey: 'onboarding.rail.workspace' },
];

/**
 * The same cards where the browser asks before an extension may work on a
 * site: allowing it stands in the pin's place.
 */
export const ONBOARDING_STEPS_ALLOW_FIRST: readonly OnboardingStep[] = [
  { id: 'allow', number: 1, followUp: false, nameKey: 'onboarding.rail.allow' },
  ...ONBOARDING_STEPS.slice(1),
];

/** How many numbered steps the page counts. */
export const ONBOARDING_STEP_TOTAL = 4;
