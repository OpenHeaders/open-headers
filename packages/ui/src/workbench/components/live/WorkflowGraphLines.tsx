/**
 * WorkflowGraphLines — the lines of the workflow graph, as the workflows
 * redesign draws them: one per dependency, square turns rounded, a port
 * dot where it leaves a step and an arrowhead where it enters one, its
 * condition as a label, the captures its child reads as chips, and a
 * capsule where the lines of a step with a run condition meet.
 *
 * A line the last run took is dark and its label bold; one it did not
 * take is dashed and its label struck. A highlighted line is drawn
 * again over all the others, in the strong line colour and a little
 * thicker — never in the accent, which is the selected step's border
 * alone: the lines of the selected step, a selected line and the line
 * under the pointer; and, while a step's path is shown, the lines on
 * that path alone, the rest fading (`graph-path.ts`). The highlight is
 * always in the page and only shown or hidden, so the change is eased.
 *
 * The lines lie under the nodes and their labels over them, so the
 * nodes are handed in as children and drawn between the two.
 */

import { CloseOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tooltip } from 'antd';
import type React from 'react';
import { useState } from 'react';
import type { GraphLineState, LineTruth } from './graph-lines';
import { FADE_TRANSITION, FADED_OPACITY, type GraphPath } from './graph-path';
import { arrowHeadPath, type RoutedCapsule, type RoutedLine } from './graph-routing';

export interface GraphLineView extends RoutedLine {
  /** Its condition in words. */
  text: string;
  /** The captures of its parent that its child reads. */
  chips: readonly string[];
  state: GraphLineState;
}

export interface GraphCapsuleView extends RoutedCapsule {
  state: LineTruth;
}

export interface GraphEdgeRef {
  from: string;
  to: string;
}

interface WorkflowGraphLinesProps {
  width: number;
  height: number;
  lines: readonly GraphLineView[];
  capsules: readonly GraphCapsuleView[];
  selectedStepId: string | null;
  selectedEdge: GraphEdgeRef | null;
  /** The path the graph is showing — `null` while it shows none. */
  path: GraphPath | null;
  /** Present on a graph that can be edited: a press on a line selects it. */
  onSelectEdge?: (edge: GraphEdgeRef) => void;
  onRemoveEdge?: (edge: GraphEdgeRef) => void;
  /** The nodes. */
  children: React.ReactNode;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const TAKEN_INK = 'var(--oh-wf-line-taken)';
const LIT_INK = TAKEN_INK;
const LINE_W = 1.5;
const LIT_LINE_W = 2;
const LABEL_MAX_WIDTH = 118;
const CAPSULE_MIN_W = 30;
const CAPSULE_H = 16;

const sameEdge = (a: GraphEdgeRef | null, b: GraphEdgeRef): boolean =>
  a !== null && a.from === b.from && a.to === b.to;

const inkOf = (truth: LineTruth): string => (truth === 'taken' ? TAKEN_INK : 'var(--oh-wf-line)');

const dashOf = (truth: LineTruth): string | undefined => (truth === 'not-taken' ? '3 4' : undefined);

/** Drawn last is drawn on top: a taken line over the rest. */
const rankOf = (truth: LineTruth): number => (truth === 'taken' ? 1 : 0);

const fadedStyle = (faded: boolean): React.CSSProperties => ({
  opacity: faded ? FADED_OPACITY : 1,
  transition: FADE_TRANSITION,
});

const shownStyle = (shown: boolean): React.CSSProperties => ({ opacity: shown ? 1 : 0, transition: FADE_TRANSITION });

const LABEL_INK: Record<GraphLineState['label'], React.CSSProperties> = {
  unknown: { color: 'var(--oh-wf-text-secondary)' },
  true: { color: 'var(--oh-wf-text)', fontWeight: 600 },
  false: { color: 'var(--oh-wf-text-secondary)', textDecoration: 'line-through' },
};

interface Emphasis {
  lit: boolean;
  faded: boolean;
}

/** A line's ink: its run, the port dot where it leaves a step, the arrowhead where it enters one. */
const LineInk: React.FC<{
  line: GraphLineView;
  width: number;
  /** Set on the line's own ink, which says its state to whoever reads the page. */
  own?: Emphasis & { selected: boolean };
}> = ({ line, width, own }) => (
  <>
    <path
      data-testid={own && `wf-graph-edge-${line.from}-${line.to}`}
      data-selected={own?.selected ? 'true' : undefined}
      data-highlight={own?.lit ? 'true' : undefined}
      data-faded={own?.faded ? 'true' : undefined}
      data-truth={own && line.state.line}
      d={line.d}
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dashOf(line.state.line)}
    />
    <circle cx={line.port.x} cy={line.port.y} r={2.7} fill="currentColor" />
    {line.arrow !== undefined && <path d={arrowHeadPath(line.arrow)} fill="currentColor" />}
  </>
);

/** The arrow from a capsule into its step. */
const CapsuleInk: React.FC<{ capsule: GraphCapsuleView; width: number }> = ({ capsule, width }) => (
  <>
    <path
      d={capsule.d}
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeDasharray={dashOf(capsule.state)}
    />
    <path d={arrowHeadPath(capsule.arrow)} fill="currentColor" />
  </>
);

const WorkflowGraphLines: React.FC<WorkflowGraphLinesProps> = ({
  width,
  height,
  lines,
  capsules,
  selectedStepId,
  selectedEdge,
  path,
  onSelectEdge,
  onRemoveEdge,
  children,
}) => {
  const t = useT();
  const [hovered, setHovered] = useState<GraphEdgeRef | null>(null);

  // While a path is shown it alone is highlighted, and what is off it fades.
  const emphasisOfLine = (line: GraphLineView): Emphasis => {
    const faded = path !== null && !path.holdsLine(line.from, line.to);
    const lit =
      !faded &&
      (path !== null ||
        sameEdge(selectedEdge, line) ||
        sameEdge(hovered, line) ||
        line.from === selectedStepId ||
        line.to === selectedStepId);
    return { lit, faded };
  };
  const emphasisOfCapsule = (capsule: GraphCapsuleView): Emphasis => {
    const faded = path !== null && !path.steps.has(capsule.stepId);
    return { lit: !faded && (path !== null || capsule.stepId === selectedStepId), faded };
  };

  const drawn = [...lines]
    .sort((a, b) => rankOf(a.state.line) - rankOf(b.state.line))
    .map((line) => ({ line, emphasis: emphasisOfLine(line) }));

  return (
    <>
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}
        aria-hidden="true"
      >
        {capsules.map((capsule) => (
          <g
            key={capsule.stepId}
            data-testid={`wf-graph-capsule-arrow-${capsule.stepId}`}
            data-truth={capsule.state}
            style={{ color: inkOf(capsule.state), ...fadedStyle(emphasisOfCapsule(capsule).faded) }}
          >
            <CapsuleInk capsule={capsule} width={LINE_W} />
          </g>
        ))}
        {drawn.map(({ line, emphasis }) => (
          <g key={`${line.from}->${line.to}`} style={{ color: inkOf(line.state.line), ...fadedStyle(emphasis.faded) }}>
            <LineInk line={line} width={LINE_W} own={{ ...emphasis, selected: sameEdge(selectedEdge, line) }} />
            {/* Widened transparent twin — what the pointer meets. SVG
                pointer-events re-enable under a none parent. */}
            <path
              data-testid={`wf-graph-edge-hit-${line.from}-${line.to}`}
              data-graph-interactive=""
              d={line.d}
              fill="none"
              stroke="transparent"
              strokeWidth={14}
              style={{ pointerEvents: 'stroke', cursor: onSelectEdge ? 'pointer' : undefined }}
              onPointerEnter={() => setHovered({ from: line.from, to: line.to })}
              onPointerLeave={() => setHovered(null)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectEdge?.({ from: line.from, to: line.to });
              }}
            />
          </g>
        ))}
        {/* The highlight, over every line's own ink. */}
        <g style={{ color: LIT_INK }}>
          {capsules.map((capsule) => (
            <g key={capsule.stepId} style={shownStyle(emphasisOfCapsule(capsule).lit)}>
              <CapsuleInk capsule={capsule} width={LIT_LINE_W} />
            </g>
          ))}
          {lines.map((line) => (
            <g key={`${line.from}->${line.to}`} style={shownStyle(emphasisOfLine(line).lit)}>
              <LineInk line={line} width={LIT_LINE_W} />
            </g>
          ))}
        </g>
      </svg>
      {children}
      {capsules.map((capsule) => (
        <div
          key={capsule.stepId}
          data-testid={`wf-graph-capsule-${capsule.stepId}`}
          style={{
            position: 'absolute',
            left: capsule.centre.x,
            top: capsule.centre.y,
            transform: 'translate(-50%, -50%)',
            minWidth: CAPSULE_MIN_W,
            height: CAPSULE_H,
            padding: '0 6px',
            whiteSpace: 'nowrap',
            boxSizing: 'border-box',
            border: '1px solid var(--oh-wf-track)',
            borderRadius: CAPSULE_H / 2,
            background: 'var(--oh-wf-surface)',
            color: 'var(--oh-wf-text-secondary)',
            textAlign: 'center',
            fontSize: 10,
            lineHeight: '14px',
            fontWeight: 600,
            pointerEvents: 'none',
            ...fadedStyle(emphasisOfCapsule(capsule).faded),
          }}
        >
          {t('workbench.editors.live.graph.capsuleAll')}
        </div>
      ))}
      {lines.map((line) => {
        const edge = { from: line.from, to: line.to };
        const selected = sameEdge(selectedEdge, line);
        return (
          <div
            key={`${line.from}->${line.to}`}
            data-testid={`wf-graph-edge-label-${line.from}-${line.to}`}
            data-graph-interactive=""
            data-truth={line.state.label}
            title={[line.text, ...line.chips].join(' · ')}
            onPointerEnter={() => setHovered(edge)}
            onPointerLeave={() => setHovered(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEdge?.(edge);
            }}
            style={{
              position: 'absolute',
              left: line.label.x,
              top: line.label.y,
              transform: line.label.align === 'right' ? 'translateX(-100%)' : undefined,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 11,
              lineHeight: '15px',
              whiteSpace: 'nowrap',
              cursor: onSelectEdge ? 'pointer' : undefined,
              ...fadedStyle(emphasisOfLine(line).faded),
            }}
          >
            <span
              style={{
                maxWidth: LABEL_MAX_WIDTH,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                ...LABEL_INK[line.state.label],
              }}
            >
              {line.text}
            </span>
            {line.chips.map((chip) => (
              <span
                key={chip}
                style={{
                  flex: 'none',
                  padding: '0 4px',
                  border: '1px solid var(--oh-wf-track)',
                  borderRadius: 4,
                  background: 'var(--oh-wf-surface)',
                  color: 'var(--oh-wf-text)',
                  fontFamily: MONO,
                  lineHeight: '13px',
                }}
              >
                {chip}
              </span>
            ))}
            {selected && onRemoveEdge && (
              <Tooltip title={t('workbench.editors.live.graph.removeDependency')}>
                <button
                  type="button"
                  data-testid={`wf-graph-edge-remove-${line.from}-${line.to}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveEdge(edge);
                  }}
                  style={{
                    flex: 'none',
                    width: 16,
                    height: 16,
                    borderRadius: '50%',
                    border: '1px solid var(--ant-color-error)',
                    background: 'var(--oh-wf-surface)',
                    color: 'var(--ant-color-error)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  <CloseOutlined style={{ fontSize: 8 }} />
                </button>
              </Tooltip>
            )}
          </div>
        );
      })}
    </>
  );
};

export default WorkflowGraphLines;
