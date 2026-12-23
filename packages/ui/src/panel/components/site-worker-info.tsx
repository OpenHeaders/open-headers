/**
 * The card behind the (i) at the end of the site worker line: one request's
 * way from the page to the network with the state's slice lit, one sentence
 * of why, and the addresses the line counts. Its action turns all of it off
 * for the tab's site, or on again. Where Debug mode would keep the worker
 * out, the card offers it as the toolbar's cards do.
 */

import type { SiteWorkerHandling } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { DebuggingBarNote } from '@openheaders/ui/shared/debug-mode';
import {
  ExampleCard,
  type ExampleCardLine,
  type InfoPopoverAction,
  type InfoPopoverContent,
} from '@openheaders/ui/shared/info-popover';
import { debugModeAction } from './debug-controls-info';
import { extractName } from './traffic/formatters';

export type SaidSiteWorkerHandling = Exclude<SiteWorkerHandling, 'none'>;

type Slice = 'asks' | 'copy' | 'own' | 'network' | 'rule';

/** Stopped by the person, the worker answers either way: from a copy, or by itself. */
const LIT: Record<SaidSiteWorkerHandling, readonly Slice[]> = {
  bypassed: ['rule'],
  held: ['copy', 'own'],
  cleared: ['copy'],
  kept: ['copy'],
  made: ['own'],
};

const SENTENCE = {
  bypassed: 'panel.siteWorker.info.bypassed',
  held: 'panel.siteWorker.info.held',
  cleared: 'panel.siteWorker.info.cleared',
  kept: 'panel.siteWorker.info.kept',
  made: 'panel.siteWorker.info.made',
} as const;

const ROW = {
  bypassed: 'panel.siteWorker.info.row.bypassed',
  held: 'panel.siteWorker.info.row.held',
  cleared: 'panel.siteWorker.info.row.cleared',
  kept: 'panel.siteWorker.info.row.kept',
  made: 'panel.siteWorker.info.row.made',
} as const;

export interface SiteWorkerInfoParams {
  handling: SaidSiteWorkerHandling;
  /** The addresses the line counts, as many as it was handed. */
  addresses: readonly string[];
  /** How many there are in all. */
  count: number;
  /** The person turned this off for the tab's site. */
  off: boolean;
  /** When set, the card offers to turn it off for the site, or on again. */
  onSetOff?: (off: boolean) => void;
  /** When set, the card offers "Enable Debug mode". */
  onEnableDebug?: () => void;
  /** When set (Debug mode is paused on the tab), the card offers "Resume". */
  onResume?: () => void;
}

function exampleLines(t: Translate, name: string): ExampleCardLine<Slice>[] {
  return [
    {
      opener: t('panel.siteWorker.info.eg.page'),
      tokens: [{ id: 'asks', text: t('panel.siteWorker.info.eg.asks', { name }) }],
    },
    {
      opener: t('panel.siteWorker.info.eg.worker'),
      tokens: [
        { id: 'copy', text: t('panel.siteWorker.info.eg.copy') },
        { id: 'own', text: t('panel.siteWorker.info.eg.own') },
        { id: 'network', text: t('panel.siteWorker.info.eg.network') },
      ],
    },
    {
      opener: t('panel.siteWorker.info.eg.networkOpener'),
      tokens: [{ id: 'rule', text: t('panel.siteWorker.info.eg.rule') }],
    },
  ];
}

export function buildSiteWorkerInfo(
  t: Translate,
  { handling, addresses, count, off, onSetOff, onEnableDebug, onResume }: SiteWorkerInfoParams,
): InfoPopoverContent {
  // Debug mode keeps the worker out for good only where the answer is of its own making.
  const debugMode = handling === 'made' ? debugModeAction(t, { onEnableDebug, onResume }) : undefined;
  const turnsDebugModeOn = debugMode !== undefined && !onResume;
  // The way back on is the card's main act, unless Debug mode is offered beside it.
  const turn: InfoPopoverAction | undefined = onSetOff && {
    label: t(off ? 'panel.siteWorker.info.turnOn' : 'panel.siteWorker.info.turnOff'),
    onClick: () => onSetOff(!off),
    primary: off && debugMode === undefined,
  };
  const actions = [...(turn ? [turn] : []), ...(debugMode ?? [])];
  const rows = addresses.map((url) => ({
    key: url,
    label: extractName(url).name,
    labelClassName: 'dt-site-worker-address',
    desc: t(ROW[handling]),
  }));
  const more = count - addresses.length;
  return {
    title: t('panel.siteWorker.info.title'),
    diagram: (
      <ExampleCard
        caption={t('panel.siteWorker.info.exampleCaption')}
        lines={exampleLines(t, addresses.length > 0 ? extractName(addresses[0]).name : '')}
        lit={new Set(LIT[handling])}
      />
    ),
    // Stopped by the person's word for the site, not by a press on this tab.
    summary: t(off && handling === 'held' ? 'panel.siteWorker.info.heldOff' : SENTENCE[handling]),
    description: turnsDebugModeOn ? <DebuggingBarNote /> : undefined,
    sections:
      rows.length > 0
        ? [
            {
              heading: t('panel.siteWorker.info.onThisTab'),
              items:
                more > 0
                  ? [...rows, { key: 'more', label: '…', desc: t('panel.siteWorker.info.more', { count: more }) }]
                  : rows,
            },
          ]
        : undefined,
    actions: actions.length > 0 ? actions : undefined,
  };
}
