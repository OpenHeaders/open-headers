/**
 * The ring on a row a service worker answered itself: its hover is the
 * panel language's sentence, read from the row's cell messages.
 */

import { getTranslator, loadCatalog } from '@openheaders/i18n';
import { COLUMN_DEFS } from '@openheaders/ui/panel/components/traffic/columns';
import { buildCellMessages, type CellContext } from '@openheaders/ui/panel/components/traffic/render-cell';
import { TrafficRow } from '@openheaders/ui/panel/components/traffic/TrafficRow';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { buildRowAnnotationMessages } from '@openheaders/ui/panel/data/row-annotations';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeFire, makeRow } from '../../__factories__/lifecycle';

function ctxFor(locale: 'en' | 'de'): CellContext {
  const t = getTranslator(locale);
  return {
    waterfall: {
      mode: 'duration',
      metric: 'duration',
      max: 1,
      colPx: 200,
      t0: 0,
      valuesMode: 'off',
      valueFormat: 'relative',
      timestampTz: 'local',
      explainValue: false,
      popoverLayout: 'auto',
      panelPx: 0,
    },
    preflight: new Map(),
    onJumpTo: () => {},
    superseded: { latestNavStartedAtMs: 0, navStartsMs: [] },
    cdpEnhanced: true,
    connectionOpeners: new Map(),
    resolvedInitiators: new Map(),
    annotationCtx: { anchor: { latestNavStartedAtMs: 0, navStartsMs: [] }, source: 'cdp' },
    annotationMessages: buildRowAnnotationMessages(t),
    onAnnotationJump: () => {},
    cellMessages: buildCellMessages(t),
  };
}

const HELD_ROW: InspectorRowWithFires = {
  ...makeRow(),
  heldBack: [makeFire('rule_a', { authoritative: false, evidence: 'silent' })],
};

function dotOf(row: InspectorRowWithFires, locale: 'en' | 'de', showFireDots = true) {
  const { container } = render(
    <TrafficRow
      row={row}
      columns={[COLUMN_DEFS.name]}
      gridTemplate="14px 14px 1fr"
      showFireDots={showFireDots}
      selected={false}
      flash={false}
      onSelect={() => {}}
      onContextMenu={() => {}}
      ctx={ctxFor(locale)}
    />,
  );
  return container.querySelector('.dt-fire-dot');
}

describe('TrafficRow — the ring of a held-back rule', () => {
  it('says in English that a service worker answered and no rule ran', () => {
    const ring = dotOf(HELD_ROW, 'en');
    expect(ring?.classList.contains('dt-fire-dot--held')).toBe(true);
    expect(ring?.getAttribute('title')).toBe('Rule held back — a service worker answered the request; no rule ran');
  });

  it('says it in the panel language', async () => {
    await loadCatalog('de');
    const ring = dotOf(HELD_ROW, 'de');
    expect(ring?.getAttribute('title')).toBe(
      'Regel zurückgehalten — ein Service Worker hat die Anfrage beantwortet; keine Regel wurde angewendet',
    );
  });

  it('keeps the dot of a rule that ran over the ring', () => {
    const dot = dotOf({ ...HELD_ROW, fires: [makeFire('rule_b')] }, 'en');
    expect(dot?.classList.contains('dt-fire-dot--held')).toBe(false);
    expect(dot?.getAttribute('title')).toContain('Rule applied');
  });

  it('draws no mark on a row with neither, or with the column off', () => {
    expect(dotOf(makeRow(), 'en')).toBeNull();
    expect(dotOf(HELD_ROW, 'en', false)).toBeNull();
  });
});
