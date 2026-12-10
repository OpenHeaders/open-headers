/**
 * What the Payload section says of a request body that is not shown: a
 * title, one sentence, and the way to change that where there is one.
 *
 *   - The body stayed with a debugger that has left the tab, or the tab has
 *     left the page: Debug mode no longer keeps it.
 *   - It is larger than a body is shown at: its size.
 *   - The capture that built the row keeps no body: read from how Debug mode
 *     stands on the tab now, with the control that brings it where it is off.
 *
 * A body nothing kept, where no control here would bring it, leads on: the
 * request made again is the way.
 */

import type { SentBodyAnswer, SentBodyRefusal } from '@openheaders/core/request-lifecycle';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { ReactNode } from 'react';
import type { SentBodyWay } from '../../data/sent-body';
import type { TabDebugStanding, TabKeeping } from '../../data/tab-debug-standing';
import { formatSize } from '../traffic/formatters';

export interface SentBodyNotice {
  readonly title: string;
  readonly detail: string;
  readonly control?: ReactNode;
  /** Nothing kept the body and no control here brings it: the request made again is the way. */
  readonly leadsOn?: boolean;
}

/** A body the capture never held, by what keeps bodies on the tab now. */
const NEVER_KEPT: Record<TabKeeping, MessageKey> = {
  nothing: 'panel.inspector.payload.keptWithDebugMode',
  paused: 'shared.chrome.debug.pausedOnTab',
  'debug-mode': 'panel.inspector.sendAgain.madeBeforeDebugMode',
  devtools: 'panel.inspector.sendAgain.madeBeforeDevtools',
};

function refusalNotice(t: Translate, reason: SentBodyRefusal, bytes: number | undefined): SentBodyNotice {
  if (reason === 'not-kept') {
    return {
      title: t('panel.inspector.payload.notKeptTitle'),
      detail: t('panel.inspector.payload.noLongerKept'),
      leadsOn: true,
    };
  }
  if (reason === 'too-large') {
    return {
      title: t('panel.inspector.payload.notShownTitle'),
      detail:
        bytes === undefined
          ? t('panel.inspector.bodyState.unavailable.tooLarge')
          : t('panel.inspector.payload.tooLargeSized', { size: formatSize(bytes) }),
    };
  }
  return { title: t('panel.inspector.payload.notShownTitle'), detail: t('panel.inspector.payload.notRead') };
}

/** The notice for a sent body that is not shown; `null` while it is being read and once it is there. */
export function sentBodyNotice(
  t: Translate,
  way: SentBodyWay,
  answer: SentBodyAnswer | null,
  standing: TabDebugStanding | null,
): SentBodyNotice | null {
  if (way === 'never-kept') {
    const keeping = standing?.keeping ?? 'nothing';
    const bringsItBack = keeping === 'nothing' || keeping === 'paused';
    return {
      title: t('panel.inspector.payload.notKeptTitle'),
      detail: t(NEVER_KEPT[keeping]),
      control: bringsItBack ? standing?.control : undefined,
      leadsOn: !bringsItBack,
    };
  }
  if (way === 'gone') return refusalNotice(t, 'not-kept', undefined);
  if (answer === null || answer.ok) return null;
  return refusalNotice(t, answer.reason, answer.bytes);
}
