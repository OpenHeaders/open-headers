/**
 * What a surface says of a `{{live.…}}` reference for a state: the one
 * sentence, its tone, and the one act its popover offers — derived
 * together so the three can't drift, and read by every surface that
 * names the reference so no two word it differently.
 */

import type { LiveReferenceIdleCause, LiveReferenceState } from '@openheaders/core/live';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { formatRelativeMs } from './live-display';

export type LiveReferenceAct = 'create' | 'run' | 'run-again';

export interface LiveReferenceFace {
  line: string;
  tone: 'secondary' | 'warning' | 'error';
  /** `null` where a press here changes nothing: the workflow's own tab is the way on. */
  act: LiveReferenceAct | null;
  /** The act is what the reference waits for, so its button is the primary one. */
  actIsPrimary: boolean;
}

const IDLE_LINE: Record<LiveReferenceIdleCause, MessageKey> = {
  'variable-off': 'shared.templateInput.live.variableOff',
  'workflow-missing': 'shared.templateInput.live.workflowMissing',
  'workflow-off': 'shared.templateInput.live.workflowOff',
  'workflow-unfinished': 'shared.templateInput.live.workflowUnfinished',
  'workflow-verdict-only': 'shared.templateInput.live.workflowVerdictOnly',
};

export function liveReferenceFace(
  state: LiveReferenceState,
  activeEnvironmentName: string | null,
  t: Translate,
  nowMs: number = Date.now(),
): LiveReferenceFace {
  switch (state.kind) {
    case 'no-variable':
      return { line: t('shared.templateInput.live.noVariable'), tone: 'secondary', act: 'create', actIsPrimary: false };
    case 'idle':
      return { line: t(IDLE_LINE[state.cause]), tone: 'secondary', act: null, actIsPrimary: false };
    case 'not-run': {
      const line = !state.ranElsewhere
        ? t('shared.templateInput.live.notRun')
        : activeEnvironmentName === null
          ? t('shared.templateInput.live.notRunNoEnvironment')
          : t('shared.templateInput.live.notRunInEnvironment', { name: activeEnvironmentName });
      return { line, tone: 'secondary', act: 'run', actIsPrimary: true };
    }
    case 'failed':
      return {
        line:
          state.stepId === null
            ? t('shared.templateInput.live.failed')
            : t('workbench.editors.live.overview.failedAt', { step: state.stepId }),
        tone: 'error',
        act: 'run-again',
        actIsPrimary: true,
      };
    case 'no-value':
      return { line: t('shared.templateInput.live.noValue'), tone: 'warning', act: null, actIsPrimary: false };
    case 'value': {
      if (state.overridden) {
        return { line: t('shared.templateInput.live.overridden'), tone: 'warning', act: null, actIsPrimary: false };
      }
      const facts = [t('workbench.editors.live.schedule.last', { when: formatRelativeMs(state.extractedAt, nowMs) })];
      if (state.expiresAt !== null) {
        facts.push(t('workbench.editors.live.schedule.expires', { when: formatRelativeMs(state.expiresAt, nowMs) }));
      }
      return {
        line: facts.join(' · '),
        tone: 'secondary',
        act: 'run-again',
        actIsPrimary: state.needsRerun || state.expired,
      };
    }
  }
}
