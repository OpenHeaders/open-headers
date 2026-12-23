import { hostNavigation } from '@openheaders/core/navigation';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { ConnectionOpener } from '../../data/connection-openers';
import { currentHarEntry, effectiveResourceType, type InspectorRowWithFires } from '../../data/inspector-row-projection';
import {
  classifyRequestState,
  hasObservedResponseData,
  isDimStatusCell,
  isPreservedUnknown,
  isUnwatchedInFlight,
  PRESERVED_UNKNOWN_LABEL,
  PRESERVED_UNKNOWN_TITLE,
  type SupersessionAnchor,
  statusCellText,
  statusCellTitle,
} from '../../data/request-state';
import {
  frameKey,
  type ResolvedFramePosition,
  sourceFileLabel,
} from '../../data/initiator/use-resolved-frames';
import type { RowAnnotationContext, RowAnnotationMessages } from '../../data/row-annotations';
import { formatBytesToKb, formatSizeInfo, type SizeInfo } from '../../data/size-info';
import type { ColumnDef } from './columns';
import { extractName, formatInitiator, getInitiatorFrame } from './formatters';
import { durationMs } from '../../data/network-columns';
import { getRole, type PreflightIndex } from './preflight-pairs';
import ResourceIcon from './ResourceIcon';
import { normalizeResourceType, RESOURCE_LABEL } from './resource-types';
import { WaterfallBar, type WaterfallScale } from './WaterfallBar';

/** Cell copy resolved once per locale — the row render loop is hot and
 *  never calls `t()` itself (the `annotationMessages` idiom). */
export interface CellMessages {
  workerGearTitle: string;
  jumpToPreflight: string;
  selectPreflightInitiator: string;
  pendingTitle: string;
  pending: string;
  unwatchedTitle: string;
  appliedTitle: string;
  inferredTitle: string;
  contradictedTitle: string;
  heldBackTitle: string;
}

export function buildCellMessages(t: Translate): CellMessages {
  return {
    workerGearTitle: t('panel.network.cell.workerGearTitle'),
    jumpToPreflight: t('panel.network.cell.jumpToPreflight'),
    selectPreflightInitiator: t('panel.network.cell.selectPreflightInitiator'),
    pendingTitle: t('panel.network.cell.pendingTitle'),
    pending: t('panel.network.cell.pending'),
    unwatchedTitle: t('panel.network.cell.unwatchedTitle'),
    appliedTitle: t('panel.network.cell.appliedTitle'),
    inferredTitle: t('panel.network.cell.inferredTitle'),
    contradictedTitle: t('panel.network.cell.contradictedTitle'),
    heldBackTitle: t('panel.network.cell.heldBackTitle'),
  };
}

export interface CellContext {
  waterfall: WaterfallScale;
  preflight: PreflightIndex;
  onJumpTo: (requestId: string) => void;
  /**
   * The latest in-view committed top-level navigation — the supersession
   * anchor. A non-terminal row bound to an earlier page (by loader id, or by
   * start-time floor when no loader id is known) is a preserved-unknown (its
   * page unloaded mid-flight).
   */
  superseded: SupersessionAnchor;
  /** CDP provenance — the in-flight waterfall popover reads the live request
   *  model with CDP, or explains the gap without it. */
  cdpEnhanced: boolean;
  /** Physical connection id → the request that opened it, so a reused-connection
   *  row's Waterfall popover can attribute the socket to its opener. */
  connectionOpeners: ReadonlyMap<string, ConnectionOpener>;
  /** Source-map-resolved initiator top frames (keyed by `frameKey`) — the
   *  Initiator column labels the original position when the map is in,
   *  matching the browser's column. */
  resolvedInitiators: ReadonlyMap<string, ResolvedFramePosition>;
  /** Classifier context for the OH annotation rail — the same supersession
   *  anchor plus provenance, bundled once per render pass. */
  annotationCtx: RowAnnotationContext;
  /** Annotation copy resolved once per locale — the rail row loop is hot
   *  and never calls `t()` itself. */
  annotationMessages: RowAnnotationMessages;
  /** Open the row's inspector tab at the annotation's detail section. */
  onAnnotationJump: (requestId: string) => void;
  /** Wire-join: jump from a wire row's `wire-seen` annotation to the
   *  browser-tab source that also witnessed the exchange. */
  onWireSeenJump?: (requestId: string) => void;
  /** Cell copy resolved once per locale — see {@link CellMessages}. */
  cellMessages: CellMessages;
}

/**
 * Render the cell for a specific column.
 */
export function renderCell(col: ColumnDef, row: InspectorRowWithFires, sizeInfo: SizeInfo, ctx: CellContext) {
  const lc = row.lifecycle;
  const requestId = lc.requestId;
  const role = getRole(ctx.preflight, requestId);
  if (col.key === 'requestNumber') {
    return <span className="dt-col-muted">{row.displayId}</span>;
  }
  if (col.key === 'name') {
    const rawType = normalizeResourceType(effectiveResourceType(lc));
    const { name } = extractName(lc.url);
    // Blocked / net-failed / HTTP-error rows swap the type icon for the
    // browser's red ✕ badge (same rule as its Name column and console rows).
    const state = classifyRequestState(lc);
    const failed = state.kind === 'blocked' || state.kind === 'failed' || state.kind === 'httpError';
    return (
      <span className="dt-col-name">
        <ResourceIcon type={rawType} failed={failed} />
        {/* Worker-issued rows carry the browser's gear glyph before the name
            (its own ⚙ prefix for requests a service worker fired itself). */}
        {lc.issuedByWorker !== undefined && (
          <span className="dt-col-name-gear" title={ctx.cellMessages.workerGearTitle}>
            ⚙
          </span>
        )}
        <span className="dt-col-name-text">{name}</span>
      </span>
    );
  }
  if (col.key === 'method') {
    // "<METHOD> + Preflight" on the parent, with the "Preflight" text
    // linking back to the preflight row.
    if (role.kind === 'parent') {
      return (
        <span>
          {lc.method}
          {' + '}
          <button
            type="button"
            className="dt-btn-link"
            onClick={(e) => {
              e.stopPropagation();
              ctx.onJumpTo(role.peerId);
            }}
            title={ctx.cellMessages.jumpToPreflight}
          >
            Preflight
          </button>
        </span>
      );
    }
    return <span>{lc.method}</span>;
  }
  if (col.key === 'status') {
    // A preserved row whose page unloaded mid-flight reads "(unknown)" unless its
    // response is confirmed by streamed body data. No data → the outcome is
    // unknowable: no status, a header-only status, or a navigation-abort artifact
    // (a net-process `200`/`ERR_ABORTED` the browser's own renderer-coupled panel
    // never recorded). With data, it keeps its real status — its response is
    // confirmed, exactly as the host keeps a navigated-away download's status.
    const preserved = isPreservedUnknown(lc, ctx.superseded);
    const preservedUnknown = preserved && !hasObservedResponseData(lc);
    // The status shows the moment it is known — never held back by the Time
    // column. The browser's own cell decides purely from the response signals
    // (a held-open WebSocket reads 101 while its Time stays Pending);
    // "(pending)" is only the cascade's last resort when no status exists.
    const label = preservedUnknown ? PRESERVED_UNKNOWN_LABEL : statusCellText(lc);
    // A row its correlator let go of with no answer seen reads "(unknown)" by its own text; its title says why.
    const unwatchedUnknown = !preservedUnknown && isUnwatchedInFlight(lc) && label === PRESERVED_UNKNOWN_LABEL;
    const title = preservedUnknown
      ? PRESERVED_UNKNOWN_TITLE
      : unwatchedUnknown
        ? ctx.cellMessages.unwatchedTitle
        : statusCellTitle(lc);
    // Grey the cell for an unknown row, a cache hit, or any no-status row
    // (pending / opaque) — browser parity is a dimmed cell, not a coloured
    // one. Everything else is plain: the browser tints no status range.
    return (
      <span
        className={preservedUnknown || isDimStatusCell(lc) ? 'dt-col-status--dim' : undefined}
        title={title}
      >
        {label}
      </span>
    );
  }
  if (col.key === 'type') {
    const rawType = normalizeResourceType(effectiveResourceType(lc));
    const label = RESOURCE_LABEL[rawType] ?? rawType;
    // A redirect leg reads "<type> / Redirect" — host parity.
    return <span>{row.isRedirectHop ? `${label} / Redirect` : label}</span>;
  }
  if (col.key === 'initiator') {
    // Preflight rows take priority: show "Preflight" linking to the
    // parent CORS request instead of the JS stack that initiated it.
    if (role.kind === 'preflight') {
      return (
        <span className="dt-col-muted">
          <button
            type="button"
            className="dt-btn-link"
            onClick={(e) => {
              e.stopPropagation();
              ctx.onJumpTo(role.peerId);
            }}
            title={ctx.cellMessages.selectPreflightInitiator}
          >
            Preflight
          </button>
          <span
            className="dt-preflight-info"
            aria-hidden="true"
            title={ctx.cellMessages.selectPreflightInitiator}
          >
            ⓘ
          </span>
        </span>
      );
    }
    // JS-initiated rows: render the call-site as a clickable link that
    // opens the host's Sources panel at the right line. The label prefers
    // the source-map-resolved original position (`hydro-analytics.ts:120`)
    // over the generated bundle line, matching the browser's column; the
    // click target stays the generated position — Sources applies the map.
    const har = currentHarEntry(lc);
    const initiator = har?._initiator;
    const frame = getInitiatorFrame(initiator);
    if (frame) {
      const resolved = ctx.resolvedInitiators.get(frameKey(frame));
      const label =
        resolved?.source != null && resolved.line != null
          ? `${sourceFileLabel(resolved.source)}:${resolved.line + 1}`
          : formatInitiator(initiator);
      const title =
        resolved?.source != null ? `${resolved.source} (generated: ${frame.url})` : frame.url;
      return (
        <span className="dt-col-muted">
          <button
            type="button"
            className="dt-btn-link"
            onClick={(e) => {
              e.stopPropagation();
              hostNavigation.openResource(frame.url, frame.lineNumber, frame.columnNumber);
            }}
            title={title}
          >
            {label}
          </button>
        </span>
      );
    }
    return <span className="dt-col-muted">{formatInitiator(initiator)}</span>;
  }
  if (col.key === 'waterfall') {
    return (
      <WaterfallBar
        row={row}
        scale={ctx.waterfall}
        cdpEnhanced={ctx.cdpEnhanced}
        superseded={ctx.superseded}
        connectionOpeners={ctx.connectionOpeners}
      />
    );
  }
  if (col.key === 'time') {
    const dur = durationMs(lc);
    const preservedUnknown = isPreservedUnknown(lc, ctx.superseded) && (dur < 0 || !hasObservedResponseData(lc));
    if (preservedUnknown || (dur < 0 && isUnwatchedInFlight(lc))) {
      // Host precedence (renderTimeCell): a positive, data-backed duration wins.
      // A preserved row that received data has an advancing endTime (our
      // `lastActivityAtMs`), so it keeps reading its elapsed time, frozen at last
      // activity — exactly as the host shows a navigated-away download. Otherwise
      // it reads "(unknown)": no streamed data (so any terminal timestamp it
      // carries — e.g. a navigation-abort instant — is not a real duration), or
      // no measurable positive duration at all. The host recorded none either.
      // A row let go of in flight reads the same where it has no duration.
      return (
        <span
          className="dt-col-cache"
          title={preservedUnknown ? PRESERVED_UNKNOWN_TITLE : ctx.cellMessages.unwatchedTitle}
        >
          {PRESERVED_UNKNOWN_LABEL}
        </span>
      );
    }
    if (dur < 0) {
      // Browser parity: an in-flight request with no measurable duration reads
      // "Pending" in the Time column (and 0.0 kB in Size), not a blank cell —
      // coupled with the Status cell's held "(pending)" above. The preserved
      // "(unknown)" branch ran first, so this only catches current-page rows.
      return (
        <span className="dt-col-cache" title={ctx.cellMessages.pendingTitle}>
          {ctx.cellMessages.pending}
        </span>
      );
    }
  }
  if (col.key === 'size') {
    if (sizeInfo.kind === 'cached') {
      const label = formatSizeInfo(sizeInfo);
      return (
        <span className="dt-col-cache" title={`Served from ${sizeInfo.source} cache`}>
          {label}
        </span>
      );
    }
    const { transferred, resource } = sizeInfo;
    if (transferred == null && resource == null) return <span />;
    const title =
      transferred != null && resource != null
        ? `${formatBytesToKb(transferred)} over the wire · ${formatBytesToKb(resource)} decoded`
        : undefined;
    return <span title={title}>{formatSizeInfo(sizeInfo)}</span>;
  }
  const value = col.extract(row);
  return <span>{value == null ? '' : value}</span>;
}
