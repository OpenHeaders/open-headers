/**
 * The legend of the workflow graph's gestures, behind the last button of
 * the draft's group (the workflow runs plan, Decisions log, S88): three
 * small cards — a step, a connection, the view — each a drawing of its
 * subject over the gestures that act on it, a gesture as its cap and
 * then what it does there; undo and redo at the foot. What it says, and
 * for which graph, is `graph-legend`'s.
 *
 * A drawing wears the graph's own marks and no word: a node's start bar
 * and head, the ring a connection is dragged from, the line, the map.
 */

import { QuestionCircleOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Popover } from 'antd';
import type React from 'react';
import { Fragment } from 'react';
import { formatChord } from '../../hooks/useWorkspaceShortcuts';
import { REQUEST_KIND_COLORS } from '../sidebar/icons';
import {
  DELETE_KEY_CAP,
  LEGEND_GESTURE_WORD,
  type LegendFacts,
  type LegendGesture,
  type LegendSubject,
  legendCardsOf,
} from './graph-legend';
import { REDO_HINT_CHORD, UNDO_CHORD } from './use-draft-history';

/** A key or a gesture, drawn as the app's key cap. */
const Cap: React.FC<{ children: string }> = ({ children }) => <kbd className="kbd-key">{children}</kbd>;

/** A node as the graph draws it, small and without its words. */
const DrawnNode: React.FC<{ top: number; left?: number; selected?: boolean; start?: boolean }> = ({
  top,
  left,
  selected = false,
  start = false,
}) => (
  <span
    className="oh-wf-legend-node"
    data-selected={selected ? 'true' : undefined}
    style={left === undefined ? { top } : { top, left, marginLeft: 0 }}
  >
    <span className="oh-wf-legend-node-face">
      {start && <span className="oh-wf-legend-node-start" />}
      <span className="oh-wf-legend-node-head">
        <span className="oh-wf-legend-node-code" style={{ background: REQUEST_KIND_COLORS.http }} />
        <span className="oh-wf-legend-node-name" />
        <span className="oh-wf-legend-node-kind" />
      </span>
      <span className="oh-wf-legend-node-body">
        <span className="oh-wf-legend-node-mark" />
        <span className="oh-wf-legend-node-lines">
          <span style={{ width: 62 }} />
          <span style={{ width: 44 }} />
        </span>
      </span>
    </span>
  </span>
);

/** A subject's drawing: a step selected, a line from one step's ring to the next, the ground with its map. */
const Drawing: React.FC<{ subject: LegendSubject; withMap: boolean }> = ({ subject, withMap }) => (
  <div className="oh-wf-legend-scene" aria-hidden="true">
    {subject === 'step' && <DrawnNode top={14} selected start />}
    {subject === 'connection' && (
      <>
        <DrawnNode top={-22} />
        <svg className="oh-wf-legend-line" width="10" height="36" viewBox="0 0 10 36" role="presentation">
          <path d="M5 0V28" fill="none" strokeWidth="1.4" />
          <path d="M1.5 27h7L5 33z" stroke="none" />
        </svg>
        <span className="oh-wf-legend-ring" />
        <DrawnNode top={58} />
      </>
    )}
    {subject === 'view' && (
      <>
        <DrawnNode top={-20} left={10} />
        {withMap && <span className="oh-wf-legend-map" />}
      </>
    )}
  </div>
);

const GraphLegend: React.FC<LegendFacts> = (facts) => {
  const t = useT();
  const capOf = (gesture: LegendGesture): string =>
    gesture === 'delete' ? DELETE_KEY_CAP : t(LEGEND_GESTURE_WORD[gesture]);
  const legend = (
    <div className="oh-wf-legend" data-testid="wf-graph-legend">
      <b className="oh-wf-legend-title">{t('workbench.editors.live.graph.legendTitle')}</b>
      <div className="oh-wf-legend-cards">
        {legendCardsOf(facts).map((card) => (
          <div key={card.subject} className="oh-wf-legend-card" data-testid={`wf-graph-legend-card-${card.subject}`}>
            <Drawing subject={card.subject} withMap={facts.withMap} />
            <div className="oh-wf-legend-subject" data-testid={`wf-graph-legend-subject-${card.subject}`}>
              {t(card.title)}
            </div>
            {card.rows.map((row) => (
              <div key={row.effect} className="oh-wf-legend-row" data-testid={`wf-graph-legend-row-${row.effect}`}>
                {row.gestures.map((gesture, index) => (
                  <Fragment key={gesture}>
                    {index > 0 && <span className="oh-wf-legend-or">{t('workbench.editors.live.graph.legendOr')}</span>}
                    <Cap>{capOf(gesture)}</Cap>
                  </Fragment>
                ))}
                <span>{t(row.word)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="oh-wf-legend-foot" data-testid="wf-graph-legend-foot">
        <span>
          <Cap>{formatChord(UNDO_CHORD)}</Cap>
          <span>{t('workbench.editors.live.graph.undo')}</span>
        </span>
        <span>
          <Cap>{formatChord(REDO_HINT_CHORD)}</Cap>
          <span>{t('workbench.editors.live.graph.redo')}</span>
        </span>
      </div>
    </div>
  );
  return (
    <Popover content={legend} placement="topLeft">
      <Button
        type="text"
        size="small"
        data-testid="wf-graph-legend-toggle"
        aria-label={t('workbench.editors.live.graph.legendTitle')}
        icon={<QuestionCircleOutlined />}
      />
    </Popover>
  );
};

export default GraphLegend;
