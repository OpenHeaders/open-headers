/**
 * MessagesView — WebSocket frame log for an upgraded HTTP connection,
 * matching the host's Messages tab:
 *
 *   - Toolbar: Clear all, All / Send / Receive direction filter, regex
 *     filter (invalid patterns degrade to a literal match; a modified
 *     frame matches on either of its sides), the
 *     connection-scoped "Override message" create action and the
 *     `View ▾` menu (compact / wide column layout, persisted via
 *     `devpanelNetwork.messagesLayout`, plus the grid/payload split
 *     orientation).
 *   - Grid: fire rail | direction rail | Data | Length | Time. The fire
 *     rail mirrors the traffic table's — a per-frame dot where a fired
 *     `ws` rule accounts for the frame (see `message-fire-rail.ts`).
 *     A frame with a derivable modification renders its Data cell split
 *     Original | Modified, and the preview pane mirrors the split with
 *     labeled panes — the Response tab's two-sided idiom.
 *     Time is the one sortable column,
 *     ascending by default; the list follows the tail while parked at
 *     the bottom (same pin semantics as the main traffic table). The
 *     headers reuse the traffic table's anatomy — drag-resizable
 *     dividers and hover-revealed (i) popovers that each highlight one
 *     slice of a shared example frame.
 *   - Hovering a row reveals the right-edge actions (Headers-row
 *     idiom): copy the payload, and the rule action — "Edit rule" when
 *     a ws rule accounts for THIS frame (per-frame attribution),
 *     otherwise "Override" opening the quick-create popover seeded from
 *     the hovered frame. Who may not make a rule gets neither create —
 *     the row's Override nor the toolbar's "Override message"; "Edit
 *     rule" stays.
 *   - Selecting a row opens the payload in the "Message" section under
 *     the grid — JSON tree / verbatim text for text frames, a Base64 /
 *     Hex / UTF-8 viewer for binary frames. The section folds to its row
 *     by a press on it (`devpanelNetwork.messagesShowPreview`); see
 *     `StreamSplit` for the split, stacked (default) or side by side.
 *   - "Clear all" hides everything received so far for this request
 *     (view-local; the underlying lifecycle list is untouched).
 *   - Where the host passes a message on the page's own socket, a second
 *     section, "Send message", holds a composer (`SendMessageSection`):
 *     folded until first opened, unfolded by the toolbar's "Send message"
 *     left of "Override message", which also puts the cursor in it. What
 *     is being written is kept here, so a fold does not lose it. A socket
 *     that stands open with nothing listed yet keeps the toolbar and the
 *     sections around its empty sentence, so its first message can be
 *     written.
 *
 * Data sources and the honest empty states are unchanged from the
 * first slice: the live `lifecycle.messages` plane is preferred, the
 * HAR `_webSocketMessages` dialect is the fallback, and the heuristic
 * capture path (which can see neither) explains itself.
 */

import { CaretRightOutlined, CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { useT, type Translate } from '@openheaders/ui/context/LocaleContext';
import type { LifecycleSource, RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry, Rule } from '@openheaders/core/types';
import { InfoPopover } from '@openheaders/ui/shared/info-popover';
import { useModifiedSettings, useResetSettings, useSetting } from '@openheaders/ui/workbench/settings/hooks';
import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import { builtBeforeDebugger } from '../../data/inspector-row-projection';
import {
  firedWsRules,
  type MessageFireTier,
  type MessageFrameAttribution,
  messageFrameAttribution,
} from '../../data/message-fire-rail';
import { buildWsDraftFromConnection, buildWsDraftFromFrame } from '../../data/rule-create/rule-draft-bridge';
import type { RulesByUid } from '../../data/rule-create/use-rules-lookup';
import {
  EMPTY_MESSAGE_DRAFT,
  hostSendsStreamMessages,
  type MessageDraft,
  readStreamSend,
  useComposerFold,
} from '../../data/stream-send';
import { useTabDebugStanding } from '../../data/tab-debug-standing';
import type { InspectorFire } from '../../data/types';
import { usePanelOffers } from '../../offers/PanelOffersContext';
import { CONNECTION_FRAME, useRulePopover } from '../RulePopoverHost';
import { useColumnResize } from '../use-column-resize';
import { walkListSelection } from '../walk-list-selection';
import MessagePreview from './streams/MessagePreview';
import { MessagesColumnInfo, wsDirectionInfo, wsFireRailInfo } from './streams/MessagesColumnInfo';
import { MESSAGES_VIEW_MENU_KEYS, MessagesViewMenu } from './streams/MessagesViewMenu';
import SendMessageSection from './streams/SendMessageSection';
import StreamGridToolbar, { type WsDirectionFilter } from './streams/StreamGridToolbar';
import StreamSplit, { type StreamSection } from './streams/StreamSplit';
import { StreamRowViewAction } from './streams/StreamRowViewAction';
import { buildTextPredicate, DEFAULT_TEXT_MATCH_CONFIG, type TextMatchConfig } from '../../data/text-match';
import { formatStreamTime, streamTimeTooltip } from './streams/stream-time';
import { useMessagesSplitLayout } from './streams/use-messages-split-layout';
import { useStickToBottom } from './streams/use-stick-to-bottom';
import { STREAM_ROW_PX, useStreamRowWindow } from './streams/use-stream-row-window';
import { WS_COLUMNS, wsColumnMinWidth, wsGridTemplate } from './streams/ws-grid';
import {
  frameDataLabel,
  frameLengthLabel,
  opcodeDescription,
  WS_OPCODE_TEXT,
  WS_SYNTHETIC_INDEX_BASE,
  type WsDisplayFrame,
  wsDisplayFrames,
} from './streams/ws-frames';

export function hasWebSocketMessages(har: InspectorHarEntry): boolean {
  const msgs = har._webSocketMessages;
  return Array.isArray(msgs) && msgs.length > 0;
}

type SortDirection = 'asc' | 'desc';

/** The room the composer opens at, its row with it: eight lines of text over its bar. */
const COMPOSER_PX = 226;
/** The room the Message section opens at over a composer, its row with it. */
const MESSAGE_PX = 214;

interface MessagesViewProps {
  lifecycle: RequestLifecycle;
  har: InspectorHarEntry | null;
  /** Which correlator feeds the tab — drives the honest empty-state copy. */
  source: LifecycleSource;
  /** The row's rule fires — narrowed to `ws` rules for the fire rail. */
  fires: readonly InspectorFire[];
  rulesByUid: RulesByUid;
}

const FIRE_DOT_CLASS: Record<MessageFireTier, string> = {
  applied: 'dt-fire-dot--auth',
  inferred: 'dt-fire-dot--inferred',
};

// Row copy resolved once per locale — the virtualized frame loop reads
// this object, never `t()` (per-row law).
function buildRowLabels(t: Translate) {
  return {
    fire: {
      applied: t('panel.inspector.streams.fire.appliedFrame'),
      inferred: t('panel.inspector.streams.fire.inferredFrame'),
      injected: t('panel.inspector.streams.fire.injectedFrame'),
      replaced: t('panel.inspector.streams.fire.replacedFrame'),
      droppedSend: t('panel.inspector.streams.fire.droppedSendFrame'),
      droppedRecv: t('panel.inspector.streams.fire.droppedRecvFrame'),
    },
    copied: t('panel.inspector.streams.row.copied'),
    copyPayload: t('panel.inspector.streams.row.copyPayload'),
    editRule: t('panel.inspector.streams.row.editRule'),
    override: t('panel.inspector.streams.row.override'),
    editRuleTitle: t('panel.inspector.messages.editRuleTitle'),
    createRuleTitle: t('panel.inspector.messages.createRuleTitle'),
    droppedSendCell: t('panel.inspector.streams.row.droppedSendCell'),
    droppedRecvCell: t('panel.inspector.streams.row.droppedRecvCell'),
    notCaptured: t('panel.inspector.streams.row.notCaptured'),
    syntheticDroppedTitle: t('panel.inspector.messages.syntheticDroppedTitle'),
    syntheticInjectedTitle: t('panel.inspector.messages.syntheticInjectedTitle'),
    handedTitle: t('panel.inspector.messages.handedTitle'),
    sortByTime: t('panel.inspector.streams.sortByTitle', { column: 'time' }),
  };
}
type RowLabels = ReturnType<typeof buildRowLabels>;

/** Dot tooltip — a capture-backed dot states what the wrapper recorded;
 *  the derived tiers keep the generic tier copy. */
function fireDotTitle(
  labels: RowLabels,
  frame: WsDisplayFrame,
  tier: MessageFireTier,
  modification: MessageFrameAttribution['modification'],
): string {
  const op = frame.capture?.op;
  if (op === 'injected') return labels.fire.injected;
  if (op === 'replaced') return labels.fire.replaced;
  if (op === 'dropped' || modification?.kind === 'dropped') {
    return frame.type === 'send' ? labels.fire.droppedSend : labels.fire.droppedRecv;
  }
  return labels.fire[tier];
}

function directionClass(type: WsDisplayFrame['type']): string {
  if (type === 'send') return 'dt-ws-row--send';
  if (type === 'error') return 'dt-ws-row--error';
  return 'dt-ws-row--recv';
}

function directionArrow(type: WsDisplayFrame['type']): string {
  if (type === 'send') return '⬆';
  if (type === 'error') return '⚠';
  return '⬇';
}

export default function MessagesView({ lifecycle, har, source, fires, rulesByUid }: MessagesViewProps) {
  const t = useT();
  const rowLabels = useMemo(() => buildRowLabels(t), [t]);
  const fireRailInfo = useMemo(() => wsFireRailInfo(t), [t]);
  const directionInfo = useMemo(() => wsDirectionInfo(t), [t]);
  const [direction, setDirection] = useState<WsDirectionFilter>('all');
  const [filterText, setFilterText] = useState('');
  const [filterConfig, setFilterConfig] = useState<TextMatchConfig>(DEFAULT_TEXT_MATCH_CONFIG);
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  // Clear-all floors — wire frames and capture-minted synthetic rows index
  // in separate spaces (synthetic from WS_SYNTHETIC_INDEX_BASE), so each
  // stream keeps its own "hide everything before" ordinal.
  const [clearedFloors, setClearedFloors] = useState({ wire: 0, synth: 0 });
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  // What is being written for this socket, and how often its writing was asked for.
  const [draft, setDraft] = useState<MessageDraft>(EMPTY_MESSAGE_DRAFT);
  const changeDraft = useCallback((changed: Partial<MessageDraft>) => setDraft((d) => ({ ...d, ...changed })), []);
  const [composerAsked, setComposerAsked] = useState(0);
  const [composerFold, setComposerFold] = useComposerFold();
  const standing = useTabDebugStanding();
  const cannotSend = readStreamSend(lifecycle, standing?.keeping ?? null);
  const offersSend = hostSendsStreamMessages() && cannotSend !== 'not-a-socket';

  const listRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useMessagesSplitLayout();
  const [gridLayout, setGridLayout] = useSetting('devpanelNetwork.messagesLayout');
  const [showPreview, setShowPreview] = useSetting('devpanelNetwork.messagesShowPreview');
  const viewMenuModified = useModifiedSettings(MESSAGES_VIEW_MENU_KEYS);
  const resetViewMenu = useResetSettings(MESSAGES_VIEW_MENU_KEYS);
  const { columnWidths, registerCellRef, beginResize, resetColumnWidth } = useColumnResize(wsColumnMinWidth);

  const all = useMemo(() => wsDisplayFrames(lifecycle, har), [lifecycle, har]);

  const wsRules = useMemo(() => firedWsRules(fires, rulesByUid), [fires, rulesByUid]);

  // Fire-rail attribution per frame — a joined wrapper capture is
  // recorded proof (needs no live rule); capture-less frames derive from
  // the row's fired ws rules. Tier drives the dot, the modification view
  // drives the Original | Modified split (see `message-fire-rail.ts` for
  // the attribution-honesty contract).
  const attributionByIndex = useMemo(() => {
    const map = new Map<number, MessageFrameAttribution>();
    for (const frame of all) {
      const attribution = messageFrameAttribution(wsRules, frame);
      if (attribution !== null) map.set(frame.index, attribution);
    }
    return map;
  }, [all, wsRules]);

  // Hover row actions — copy the payload; edit THE rule that accounts
  // for the hovered frame (per-frame attribution, so a frame no rule
  // touched never offers another frame's rule) in the shared quick-edit
  // popover, or — scaffold doctrine — create one seeded from the frame.
  const rulePopover = useRulePopover();
  const { createRule: mayCreate } = usePanelOffers();
  const editRuleForFrame = (frame: WsDisplayFrame): Rule | null => {
    const ruleUid = attributionByIndex.get(frame.index)?.ruleUid;
    if (ruleUid === undefined) return null;
    const rule = rulesByUid.get(ruleUid);
    return rule?.type === 'ws' ? rule : null;
  };
  const openRuleAction = (e: ReactMouseEvent<HTMLButtonElement>, frame: WsDisplayFrame): void => {
    e.stopPropagation();
    const editRule = editRuleForFrame(frame);
    if (editRule) {
      rulePopover.open({ anchorEl: e.currentTarget, rule: editRule }, { pinned: true });
      return;
    }
    rulePopover.open(
      {
        mode: 'create-message',
        anchorEl: e.currentTarget,
        draft: buildWsDraftFromFrame(lifecycle, frame),
        requestId: lifecycle.requestId,
        frameIndex: frame.index,
      },
      { pinned: true },
    );
  };
  // Toolbar's connection-scoped create — no frame behind it, so the
  // draft carries selector defaults and the session keys on the
  // CONNECTION_FRAME sentinel instead of a frame index.
  const openConnectionOverride = (e: ReactMouseEvent<HTMLButtonElement>): void => {
    rulePopover.open(
      {
        mode: 'create-message',
        anchorEl: e.currentTarget,
        draft: buildWsDraftFromConnection(lifecycle),
        requestId: lifecycle.requestId,
        frameIndex: CONNECTION_FRAME,
      },
      { pinned: true },
    );
  };
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const handleCopy = (e: ReactMouseEvent<HTMLButtonElement>, frame: WsDisplayFrame): void => {
    e.stopPropagation();
    void navigator.clipboard?.writeText(frame.data).then(() => {
      setCopiedIndex(frame.index);
      window.setTimeout(() => setCopiedIndex((v) => (v === frame.index ? null : v)), 1200);
    });
  };

  const filterPredicate = useMemo(() => buildTextPredicate(filterText, filterConfig), [filterText, filterConfig]);

  const visible = useMemo(() => {
    const cleared = (f: WsDisplayFrame): boolean =>
      f.index >= WS_SYNTHETIC_INDEX_BASE
        ? f.index - WS_SYNTHETIC_INDEX_BASE < clearedFloors.synth
        : f.index < clearedFloors.wire;
    const afterClear = clearedFloors.wire > 0 || clearedFloors.synth > 0 ? all.filter((f) => !cleared(f)) : all;
    // A modified frame matches on either side — the captured wire data or
    // the derived replacement the split cell renders next to it.
    const takenByFilter = (f: WsDisplayFrame): boolean => {
      if (filterPredicate.empty) return true;
      if (filterPredicate.test(f.data)) return true;
      const modification = attributionByIndex.get(f.index)?.modification;
      return modification?.kind === 'replaced-in-page' && filterPredicate.test(modification.modified);
    };
    const filtered = afterClear.filter((f) => (direction === 'all' || f.type === direction) && takenByFilter(f));
    // Arrival order is time order; a stable index tiebreak keeps
    // equal-millisecond frames in wire order under both directions.
    if (sortDir === 'desc') {
      return [...filtered].sort((a, b) => b.atMs - a.atMs || b.index - a.index);
    }
    return filtered;
  }, [all, attributionByIndex, clearedFloors, direction, filterPredicate, sortDir]);

  const { onScroll: onStickScroll } = useStickToBottom(listRef, visible.length);
  // Virtualized grid — only the visible slice mounts (uniform pinned-height
  // rows; see use-stream-row-window for the sticky-header decision).
  const { onScroll: onWindowScroll, start, end, topPadPx, bottomPadPx, scrollToPos } = useStreamRowWindow(
    listRef,
    visible.length,
  );
  const onScroll = useCallback(() => {
    onStickScroll();
    onWindowScroll();
  }, [onStickScroll, onWindowScroll]);

  let empty: ReactNode = null;
  if (all.length === 0) {
    // A receive-inject writes synthetic frames straight into the page —
    // nothing crosses the wire, so an empty capture is expected. Say so
    // instead of implying the connection was silent.
    const syntheticOnly = wsRules.some((r) => r.action.operation === 'inject' && r.action.direction === 'receive');
    empty = (
      <div className="dt-empty" style={{ padding: 24 }}>
        {source !== 'cdp'
          ? t('panel.inspector.messages.emptyNoDebug')
          : builtBeforeDebugger(har)
            ? t('panel.inspector.messages.emptyOpenedBefore')
            : syntheticOnly
            ? t('panel.inspector.messages.emptySynthetic')
            : t('panel.inspector.messages.emptyNone')}
      </div>
    );
    // The sentence stands alone, unless the first message of the socket can be written here.
    if (!offersSend || cannotSend !== null) return empty;
  }

  const dropped = lifecycle.messagesDropped ?? 0;
  const selected = selectedIndex != null ? (all.find((f) => f.index === selectedIndex) ?? null) : null;

  const onClear = () => {
    // Hide everything observed so far: each stream's next ordinal is its floor.
    let wire = clearedFloors.wire;
    let synth = clearedFloors.synth;
    for (const f of all) {
      if (f.index >= WS_SYNTHETIC_INDEX_BASE) synth = Math.max(synth, f.index - WS_SYNTHETIC_INDEX_BASE + 1);
      else wire = Math.max(wire, f.index + 1);
    }
    setClearedFloors({ wire, synth });
    setSelectedIndex(null);
  };

  // Keyboard row navigation — the shared walk over the visible display
  // order (rows are pinned-height, so the Page keys' viewport is one
  // division; the zero-viewport jsdom case degrades to an arrow step).
  const handleListKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const el = listRef.current;
    const pageRows = el && el.clientHeight > 0 ? Math.max(1, Math.floor(el.clientHeight / STREAM_ROW_PX) - 1) : 1;
    const pos = selectedIndex == null ? -1 : visible.findIndex((f) => f.index === selectedIndex);
    const next = walkListSelection(visible.length, pos, e.key, pageRows);
    if (next === null) return;
    e.preventDefault();
    setSelectedIndex(visible[next].index);
    scrollToPos(next);
  };

  const sections: StreamSection[] = [
    {
      key: 'message',
      title: t('panel.inspector.streams.section.message'),
      open: showPreview,
      onOpenChange: setShowPreview,
      preferredSize: offersSend ? MESSAGE_PX : undefined,
      body: (
        <div className="dt-ws-preview">
          <MessagePreview
            frame={selected}
            attribution={selected !== null ? (attributionByIndex.get(selected.index) ?? null) : null}
          />
        </div>
      ),
    },
  ];
  if (offersSend) {
    sections.push({
      key: 'send',
      title: t('panel.inspector.streams.section.sendMessage'),
      open: composerFold === 'open',
      onOpenChange: (open) => setComposerFold(open ? 'open' : 'folded'),
      preferredSize: COMPOSER_PX,
      body: (
        <SendMessageSection lifecycle={lifecycle} draft={draft} onDraftChange={changeDraft} focusAt={composerAsked} />
      ),
    });
  }

  return (
    <div className="dt-ws-view" style={{ '--dt-ws-cols': wsGridTemplate(columnWidths, gridLayout) } as CSSProperties}>
      <StreamGridToolbar
        onClear={onClear}
        directionFilter={{ value: direction, onChange: setDirection }}
        filterText={filterText}
        onFilterTextChange={setFilterText}
        filterConfig={filterConfig}
        onFilterConfigChange={setFilterConfig}
        filterError={filterPredicate.error}
        filterPlaceholder={t('panel.inspector.messages.filterPlaceholder')}
        action={
          <>
            {offersSend && (
              <button
                type="button"
                className="dt-btn"
                data-testid="stream-send-open"
                title={t('panel.inspector.messages.send.openTitle')}
                onClick={() => {
                  setComposerFold('open');
                  setComposerAsked((asked) => asked + 1);
                }}
              >
                <CaretRightOutlined style={{ fontSize: 10, marginRight: 4 }} />
                {t('panel.inspector.streams.section.sendMessage')}
              </button>
            )}
            {mayCreate && (
              <button
                type="button"
                className="dt-btn dt-btn--oh"
                title={t('panel.inspector.messages.overrideMessageTitle')}
                onClick={openConnectionOverride}
              >
                {t('panel.inspector.messages.overrideMessage')}
              </button>
            )}
          </>
        }
        viewMenu={
          <MessagesViewMenu
            layout={gridLayout}
            splitLayout={layout}
            modified={viewMenuModified}
            onLayoutChange={setGridLayout}
            onSplitLayoutChange={setLayout}
            onReset={resetViewMenu}
          />
        }
      />
      {dropped > 0 && (
        <div className="dt-ws-truncation">
          {t('panel.inspector.messages.truncation', { shown: all.length, count: dropped })}
        </div>
      )}
      <StreamSplit layout={layout} sections={sections}>
        {empty ?? (
          <div
            className={`dt-ws-list${gridLayout === 'compact' ? ' dt-ws-list--compact' : ''}`}
            ref={listRef}
            onScroll={onScroll}
            role="listbox"
            aria-label={t('panel.inspector.messages.listAria')}
            tabIndex={0}
            onKeyDown={handleListKeyDown}
          >
            <div className="dt-ws-row dt-ws-row-header">
              <InfoPopover content={fireRailInfo} trigger="hover" placement="bottomLeft">
                <span className="dt-rail-head">
                  <span className="dt-rail-head-dot" />
                </span>
              </InfoPopover>
              <InfoPopover content={directionInfo} trigger="hover" placement="bottomLeft">
                <span className="dt-ws-dir dt-ws-dir-head">⇅</span>
              </InfoPopover>
              {WS_COLUMNS.map((col) => (
                <div key={col.key} className="dt-col-header-cell" ref={registerCellRef(col.key)}>
                  <MessagesColumnInfo infoKey={col.key} />
                  <button
                    type="button"
                    className="dt-col-sort"
                    disabled={col.key !== 'time'}
                    title={col.key === 'time' ? rowLabels.sortByTime : undefined}
                    onClick={
                      col.key === 'time' ? () => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc')) : undefined
                    }
                  >
                    {col.label}
                    {col.key === 'time' && <span aria-hidden="true"> {sortDir === 'asc' ? '▲' : '▼'}</span>}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    className="dt-col-resizer"
                    aria-label={t('panel.inspector.streams.resizeColumnAria', { column: col.label })}
                    onPointerDown={(e) => beginResize(e, col.key)}
                    onDoubleClick={() => resetColumnWidth(col.key)}
                  />
                </div>
              ))}
            </div>
            {topPadPx > 0 && <div aria-hidden="true" style={{ height: topPadPx }} />}
            {visible.slice(start, end).map((m) => {
              const isSelected = m.index === selectedIndex;
              const attribution = attributionByIndex.get(m.index) ?? null;
              const fireTier = attribution?.tier ?? null;
              const modification = attribution?.modification ?? null;
              const droppedCopy = m.type === 'send' ? rowLabels.droppedSendCell : rowLabels.droppedRecvCell;
              const editsRule = editRuleForFrame(m) !== null;
              return (
                <div
                  key={`ws-${m.index}`}
                  className={`dt-ws-row ${directionClass(m.type)}${isSelected ? ' dt-ws-row--selected' : ''}${m.synthetic ? ' dt-ws-row--synthetic' : ''}`}
                  title={
                    m.synthetic
                      ? m.capture?.op === 'dropped'
                        ? rowLabels.syntheticDroppedTitle
                        : m.capture?.ruleUid === undefined
                          ? rowLabels.handedTitle
                          : rowLabels.syntheticInjectedTitle
                      : opcodeDescription(m.opcode, m.mask)
                  }
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => setSelectedIndex(m.index)}
                >
                  <span className="dt-col-dot">
                    {fireTier !== null && (
                      <span
                        className={`dt-fire-dot ${FIRE_DOT_CLASS[fireTier]}`}
                        title={fireDotTitle(rowLabels, m, fireTier, modification)}
                      />
                    )}
                  </span>
                  <span className="dt-ws-dir" aria-hidden="true">
                    {directionArrow(m.type)}
                  </span>
                  {modification === null ? (
                    <span className="dt-ws-data">{frameDataLabel(m)}</span>
                  ) : (
                    // Original | Modified at a glance — the wire side and
                    // the page side of the rewrite, mirroring the preview
                    // pane's split (a side the page/capture never saw
                    // says so instead of pretending).
                    <span className="dt-ws-data dt-ws-data--split">
                      <span className="dt-ws-data-side">
                        {modification.kind === 'replaced-on-wire'
                          ? (modification.original ?? <span className="dt-col-muted">{rowLabels.notCaptured}</span>)
                          : frameDataLabel(m)}
                      </span>
                      <span className="dt-ws-data-split-divider" aria-hidden="true" />
                      <span className="dt-ws-data-side">
                        {modification.kind === 'replaced-in-page' && modification.modified}
                        {modification.kind === 'replaced-on-wire' && frameDataLabel(m)}
                        {modification.kind === 'dropped' && <span className="dt-col-muted">{droppedCopy}</span>}
                      </span>
                    </span>
                  )}
                  <span className="dt-ws-len">{frameLengthLabel(m)}</span>
                  <span className="dt-ws-time" title={streamTimeTooltip(m.atMs)}>
                    {formatStreamTime(m.atMs)}
                  </span>
                  <span className="dt-ws-row-actions">
                    {m.type !== 'error' && m.opcode === WS_OPCODE_TEXT && <StreamRowViewAction payload={m.data} />}
                    <button
                      type="button"
                      className="dt-btn dt-btn-primary dt-ws-action dt-ws-action--icon"
                      data-hover-name={copiedIndex === m.index ? rowLabels.copied : rowLabels.copyPayload}
                      aria-label={copiedIndex === m.index ? rowLabels.copied : rowLabels.copyPayload}
                      onClick={(e) => handleCopy(e, m)}
                    >
                      {copiedIndex === m.index ? <CheckOutlined /> : <CopyOutlined />}
                    </button>
                    {(editsRule || mayCreate) && (
                      <button
                        type="button"
                        className="dt-btn dt-btn--oh dt-ws-action"
                        data-hover-name={editsRule ? rowLabels.editRuleTitle : rowLabels.createRuleTitle}
                        onClick={(e) => openRuleAction(e, m)}
                      >
                        {editsRule ? rowLabels.editRule : rowLabels.override}
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
            {bottomPadPx > 0 && <div aria-hidden="true" style={{ height: bottomPadPx }} />}
          </div>
        )}
      </StreamSplit>
    </div>
  );
}
