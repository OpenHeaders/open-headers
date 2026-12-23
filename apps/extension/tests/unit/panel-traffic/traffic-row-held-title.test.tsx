/**
 * The mark on a row's rail, a dot of a rule that fired or the ring on a row
 * a service worker answered itself: its hover is the panel language's
 * sentence, read from the row's cell messages.
 */

import { getTranslator, loadCatalog } from '@openheaders/i18n';
import { COLUMN_DEFS } from '@openheaders/ui/panel/components/traffic/columns';
import { buildCellMessages, type CellContext } from '@openheaders/ui/panel/components/traffic/render-cell';
import { TrafficRow } from '@openheaders/ui/panel/components/traffic/TrafficRow';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { buildRowAnnotationMessages } from '@openheaders/ui/panel/data/row-annotations';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeFire, makeHar, makeRow } from '../../__factories__/lifecycle';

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

const MATCHED_FIRE = makeFire('rule_m', { authoritative: false, evidence: 'matched' });

const APPLIED_ROW = makeRow({ fires: [makeFire('rule_b')] });
const INFERRED_ROW = makeRow({ fires: [MATCHED_FIRE] });
const CONTRADICTED_ROW = makeRow({
  har: [{ ...makeHar('https://openheaders.io/'), _ohHeaderCapture: { request: 'effective', response: 'effective' } }],
  fires: [
    {
      ...MATCHED_FIRE,
      ruleSnapshot: {
        ruleUid: 'rule_m',
        name: 'Test rule',
        type: 'header',
        enabled: true,
        headerMods: [
          {
            direction: 'request',
            operation: 'override',
            headerName: 'X-OH-Test',
            valueTemplate: 'v1',
            valueResolved: 'v1',
          },
        ],
      },
    },
  ],
});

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

describe('TrafficRow — the dot of a rule that fired', () => {
  it('says in English what each dot tells', () => {
    const applied = dotOf(APPLIED_ROW, 'en');
    expect(applied?.classList.contains('dt-fire-dot--auth')).toBe(true);
    expect(applied?.getAttribute('title')).toBe(
      'Rule applied — confirmed by the engine, the in-page reporter, or the captured headers',
    );
    const inferred = dotOf(INFERRED_ROW, 'en');
    expect(inferred?.classList.contains('dt-fire-dot--inferred')).toBe(true);
    expect(inferred?.getAttribute('title')).toBe('Rule matched — application not verifiable for this request');
    const contradicted = dotOf(CONTRADICTED_ROW, 'en');
    expect(contradicted?.classList.contains('dt-fire-dot--contradicted')).toBe(true);
    expect(contradicted?.getAttribute('title')).toBe(
      'Rule contradicted — a claimed header change is disproven by the captured headers',
    );
  });

  it('says each in the panel language', async () => {
    await loadCatalog('de');
    expect(dotOf(APPLIED_ROW, 'de')?.getAttribute('title')).toBe(
      'Regel angewendet — bestätigt durch die Regel-Engine, den In-Page-Reporter oder die erfassten Header',
    );
    expect(dotOf(INFERRED_ROW, 'de')?.getAttribute('title')).toBe(
      'Regel hat gegriffen — Anwendung für diese Anfrage nicht verifizierbar',
    );
    expect(dotOf(CONTRADICTED_ROW, 'de')?.getAttribute('title')).toBe(
      'Regel widerlegt — eine behauptete Header-Änderung wird von den erfassten Headern widerlegt',
    );
  });
});
