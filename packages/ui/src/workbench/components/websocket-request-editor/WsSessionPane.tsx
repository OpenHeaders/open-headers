/**
 * WsSessionPane — the session result surface for a WebSocketRequest,
 * the `GrpcStreamPane` sibling: one pane across both phases — live
 * (CONNECTED badge, timeline fed from the `wsStreamEvent` feed) and
 * materialized (the close record rendered honestly — the clean code,
 * a foreign code verbatim, the no-Close-frame absence, or Stopped —
 * timeline fed from the snapshot's capture with the session's
 * timestamps joined positionally). The header is ONE row in the HTTP
 * ResponsePanel's format: tabs left, meta strip right-aligned in the
 * tab bar. Pre-open ends (the session never opened) render through
 * the SAME pane: a failure's classified message rides the timeline as
 * its error row and the meta strip pills Connect failed; a user abort
 * (Cancel / Stop) renders the neutral aborted row and the neutral
 * Aborted pill — never a bare error wall.
 *
 * The Handshake tab states what the platform socket exposes — the
 * negotiated subprotocol and extensions — and nothing more: undici
 * surfaces no 101 response headers, and absence rendered as absence
 * beats a synthesized grid (the capture law's display twin).
 */

import { CloseOutlined, DeleteOutlined, EllipsisOutlined } from '@ant-design/icons';
import type { ExecutedWsSnapshot, WebSocketFlavor } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Dropdown, Segmented, Tag, Typography, theme } from 'antd';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import AuthAttributionTag, { authAttributionHasBadge } from '../request-editor/response/AuthAttributionTag';
import ExecutedOnTag from '../request-editor/response/ExecutedOnTag';
import InheritedSettingsTag, { inheritedSettingsHasBadge } from '../request-editor/response/InheritedSettingsTag';
import ProxyRouteTag, { proxyRouteHasBadge } from '../request-editor/response/ProxyRouteTag';
import HeldBackTag from '../request-editor/response/HeldBackTag';
import SentAsWrittenTag, { sentAsWrittenHasBadge } from '../request-editor/response/SentAsWrittenTag';
import { type PillTone, useTonePillStyle } from '../request-editor/response/response-status';
import { SendPulseBar } from '../request-editor/response/SendPulse';
import type { SendPulseDrive } from '../request-editor/response/send-pulse';
import TrustCertificateOffer from '../request-editor/response/TrustCertificateOffer';
import ConnectionDetailsTooltip, { type ConnectionDetailsRow } from '../shared/ConnectionDetailsTooltip';
import { ExampleChip } from '../shared/ExampleChip';
import WsMessageTimeline, { type WsTimelineLifecycle } from './WsMessageTimeline';
import WsScriptsTag from './WsScriptsTag';
import WsScriptsView from './WsScriptsView';
import type { LiveWsSession, WsSessionTiming } from './useLiveWsSession';
import {
  liveLifecycleItems,
  reconnectExhaustedMessage,
  reconnectingAt,
  snapshotLifecycleItems,
  wsSessionEndTone,
} from './ws-lifecycle';
import { wsSessionPulse } from './ws-session-pulse';
import { digestFromMarks, digestFromRecord, scriptMarksOf } from './ws-scripts';

type WsSessionView = 'timeline' | 'scripts';

const { Text } = Typography;

interface WsSessionPaneProps {
  /** Non-null while the session is open. */
  live: LiveWsSession | null;
  /** A send rider is out on the open session — the bar sweeps once. */
  sending?: boolean;
  /** Sends the session refused, counted; each plays the error line. */
  sendFailures?: number;
  /** Non-null once the session settled. */
  snapshot: ExecutedWsSnapshot | null;
  /** Session-only timing captured at materialization. */
  timing: WsSessionTiming | null;
  /** Per-knob honesty notice for a page-realm session — names the
   *  configured node-only knobs that did not apply on this host.
   *  Stated inline for the session's whole life, never a gate. */
  hostNotice?: string | null;
  /** Session wire family — forwarded to the timeline's display decode. */
  flavor?: WebSocketFlavor;
  /** Events-tab listen filter — forwarded to the timeline (display
   *  only; the capture stays verbatim). Absent = no filter. */
  listenedEvents?: readonly string[];
  onClear: () => void;
  /** Connect again after a trust gesture — the editor's Connect. */
  onReconnect?: () => void;
  /** "Save message" on a timeline row — the frame becomes a saved row. */
  onSaveMessage?: (item: { dataBase64: string; binary: boolean }) => void;
  /** "Save Response" — present only when the settled session can be
   *  captured as an example (connected, non-error). First item of the
   *  ⋯ actions menu. */
  onSaveResponse?: () => void;
  /** The pane's title — the WebSocket editor's "Response" unless the
   *  mounting editor names its own (a GraphQL subscription). */
  title?: string;
  /** A protocol riding the session drives the pulse itself (a GraphQL
   *  subscription lands on its own acknowledgement and ends on its own
   *  tone); absent, the socket's lifecycle drives it. */
  pulse?: SendPulseDrive;
  /** The settled socket pill's tone when the riding protocol knows
   *  better than the socket who ended the session. */
  endTone?: PillTone;
  /** Tags leading the meta strip in both phases — a protocol riding
   *  the session states its own facts before the socket's (a GraphQL
   *  subscription's phase and events). */
  leadingTags?: React.ReactNode;
}

const WsSessionPane: React.FC<WsSessionPaneProps> = ({
  live,
  sending = false,
  sendFailures,
  snapshot,
  timing,
  hostNotice,
  flavor,
  listenedEvents,
  onClear,
  onSaveResponse,
  onReconnect,
  onSaveMessage,
  title,
  leadingTags,
  pulse,
  endTone,
}) => {
  const { token } = theme.useToken();
  const t = useT();

  const noticeStrip =
    hostNotice != null && hostNotice !== '' ? (
      <div
        style={{
          padding: '4px 12px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          flexShrink: 0,
        }}
        data-testid="ws-host-knob-notice"
      >
        <Text type="warning" style={{ fontSize: 11 }}>
          {hostNotice}
        </Text>
      </div>
    ) : null;

  const lifecycle = useMemo((): WsTimelineLifecycle => {
    if (snapshot === null) {
      return {
        ...(live !== null ? { startedAt: live.startedAt } : {}),
        connected: live !== null && live.open !== null,
        ...(live?.connectedAt !== undefined ? { connectedAt: live.connectedAt } : {}),
        ...(live?.open != null
          ? {
              handshake: {
                protocol: live.open.protocol,
                extensions: live.open.extensions,
                ...(live.open.url !== undefined ? { url: live.open.url } : {}),
                ...(live.open.requestHeaders !== undefined ? { requestHeaders: live.open.requestHeaders } : {}),
                ...(live.open.secretHeaderKeys !== undefined ? { secretHeaderKeys: live.open.secretHeaderKeys } : {}),
              },
            }
          : {}),
      };
    }
    // A pre-open failure settles as the timeline's error row — the
    // classified message verbatim at the new edge; never an
    // opened-session end row. A USER abort (the Cancel click / Stop)
    // renders as the neutral aborted row instead. Terminal instants
    // prefer the observed truth: the end frame's host stamp for the
    // teardown, the Cancel click for the abort; the editor's settle
    // stamp stays the fallback toward hosts that predate the
    // lifecycle stamps.
    const teardownAt = timing?.disconnectedAt ?? timing?.endedAt;
    if (snapshot.outcome.kind !== 'connected') {
      const terminalAt =
        snapshot.outcome.kind === 'aborted' ? (timing?.closeRequestedAt ?? timing?.endedAt) : teardownAt;
      return {
        ...(timing?.startedAt !== undefined ? { startedAt: timing.startedAt } : {}),
        connected: false,
        // The attempted handshake's facts ride a failure too — the error
        // row names the peer and shows the request it sent.
        ...(snapshot.url !== undefined
          ? {
              handshake: {
                protocol: '',
                extensions: '',
                url: snapshot.url,
                ...(snapshot.requestHeaders !== undefined ? { requestHeaders: snapshot.requestHeaders } : {}),
                ...(snapshot.secretHeaderKeys !== undefined ? { secretHeaderKeys: snapshot.secretHeaderKeys } : {}),
              },
            }
          : {}),
        ...(snapshot.outcome.kind === 'failed'
          ? {
              errorMessage: snapshot.outcome.error,
              ...(snapshot.outcome.advice !== undefined ? { errorAdvice: snapshot.outcome.advice } : {}),
            }
          : { aborted: true as const }),
        ...(terminalAt !== undefined ? { endedAt: terminalAt } : {}),
      };
    }
    return {
      ...(timing?.startedAt !== undefined ? { startedAt: timing.startedAt } : {}),
      connected: true,
      ...(timing?.connectedAt !== undefined ? { connectedAt: timing.connectedAt } : {}),
      handshake: {
        protocol: snapshot.protocol,
        extensions: snapshot.extensions,
        ...(snapshot.url !== undefined ? { url: snapshot.url } : {}),
        ...(snapshot.requestHeaders !== undefined ? { requestHeaders: snapshot.requestHeaders } : {}),
        ...(snapshot.secretHeaderKeys !== undefined ? { secretHeaderKeys: snapshot.secretHeaderKeys } : {}),
      },
      endedBy: snapshot.stopped === true ? 'stop' : 'close',
      ...(teardownAt !== undefined ? { endedAt: teardownAt } : {}),
      // The Close frame verbatim, or the honest null for a severed
      // connection; a Stop carries no close record.
      ...(snapshot.stopped === true ? {} : { close: snapshot.close }),
      ...(snapshot.reconnectExhausted !== undefined ? { reconnectExhausted: snapshot.reconnectExhausted } : {}),
    };
  }, [snapshot, live, timing, t]);

  // The settled pill — a session that opened reads Disconnected (the
  // close code, a Stop, a missing Close frame all ride the hover
  // sheet), a handshake failure Connect failed, a cancel before the
  // handshake Aborted. The tint is `wsSessionEndTone` — by whose doing
  // the end was, the one reading the send pulse paints too.
  const endPill = useTonePillStyle(snapshot === null ? 'neutral' : (endTone ?? wsSessionEndTone(snapshot, timing)));
  const closeTag = (() => {
    if (snapshot === null) return null;
    if (snapshot.outcome.kind === 'aborted') {
      return (
        <Tag color="default" style={endPill} data-testid="ws-session-close-tag">
          {t('workbench.editors.websocket.session.abortedTag')}
        </Tag>
      );
    }
    if (snapshot.outcome.kind === 'failed') {
      return (
        <Tag color="default" style={endPill} data-testid="ws-session-close-tag">
          {t('workbench.editors.websocket.session.connectFailedTag')}
        </Tag>
      );
    }
    if (snapshot.reconnectExhausted !== undefined) {
      return (
        <Tag color="default" style={endPill} data-testid="ws-session-close-tag">
          {t('workbench.editors.websocket.session.reconnectExhaustedTag')}
        </Tag>
      );
    }
    return (
      <Tag color="default" style={endPill} data-testid="ws-session-close-tag">
        {t('workbench.editors.websocket.session.disconnectedTag')}
      </Tag>
    );
  })();

  // The state pill's hover details — the reference sheet: the Connected
  // instant and the extensions answer (the selected subprotocol when
  // the server picked one); a settled pill leads with its own end
  // transition. Instants without an observation stay absent, never
  // fabricated.
  const detailRows = useMemo((): ConnectionDetailsRow[] => {
    const rows: ConnectionDetailsRow[] = [];
    // Extensions always has a row — an empty answer reads as the
    // Handshake tab's "None negotiated", so the user learns the server
    // declined the offer rather than wondering where the row went; the
    // subprotocol joins only when the server selected one.
    const handshakeRows = (open: { protocol: string; extensions: string }): void => {
      if (open.protocol !== '') rows.push({ label: t('workbench.editors.session.subprotocol'), value: open.protocol });
      rows.push({
        label: t('workbench.editors.session.extensions'),
        value: open.extensions !== '' ? open.extensions : t('workbench.editors.websocket.session.handshakeNone'),
      });
    };
    if (snapshot === null) {
      if (live === null) return rows;
      if (live.open === null) {
        rows.push({ label: t('workbench.editors.websocket.timeline.connecting'), atMs: live.startedAt });
        return rows;
      }
      if (live.connectedAt !== undefined) {
        rows.push({ label: t('workbench.editors.websocket.timeline.connected'), atMs: live.connectedAt });
      }
      handshakeRows(live.open);
      return rows;
    }
    if (timing === null) return rows;
    const teardownAt = timing.disconnectedAt ?? timing.endedAt;
    if (snapshot.outcome.kind === 'aborted') {
      const abortAt = timing.closeRequestedAt ?? timing.endedAt;
      if (abortAt !== undefined) {
        rows.push({ label: t('workbench.editors.websocket.session.abortedTag'), atMs: abortAt });
      }
    } else if (snapshot.outcome.kind === 'failed') {
      if (teardownAt !== undefined) {
        rows.push({ label: t('workbench.editors.websocket.session.connectFailedTag'), atMs: teardownAt });
      }
    } else {
      if (teardownAt !== undefined) {
        rows.push({ label: t('workbench.editors.websocket.session.disconnectedTag'), atMs: teardownAt });
      }
      rows.push({
        label: t('workbench.editors.session.closeCode'),
        value:
          snapshot.reconnectExhausted !== undefined
            ? reconnectExhaustedMessage(snapshot.reconnectExhausted, t)
            : snapshot.stopped === true
              ? t('workbench.editors.websocket.session.stoppedTag')
              : snapshot.close === null
              ? t('workbench.editors.websocket.session.noCloseFrame')
              : snapshot.close.reason !== ''
                ? `${snapshot.close.code} — ${snapshot.close.reason}`
                : String(snapshot.close.code),
      });
      if (timing.connectedAt !== undefined) {
        rows.push({ label: t('workbench.editors.websocket.timeline.connected'), atMs: timing.connectedAt });
      }
    }
    if (snapshot.outcome.kind === 'connected') handshakeRows(snapshot);
    return rows;
  }, [snapshot, live, timing, t]);

  // The live badge wears the HTTP status chip's pill — connected reads
  // as a 2xx, reconnecting as the warning wash, connecting neutral.
  const reconnecting = live !== null && snapshot === null && reconnectingAt(live.lifecycle);
  const livePill = useTonePillStyle(reconnecting ? 'warning' : live?.open !== null ? 'success' : 'neutral');

  // The session's scripts — the timeline's marks (live: the feed's;
  // settled: the snapshot's) feed the Scripts view; the tag digests the
  // marks live and the snapshot's record once settled (the record's
  // tallies outlive the mark cap). A session with no hook shows neither.
  const lifecycleItems = useMemo(
    () =>
      snapshot !== null
        ? snapshotLifecycleItems(snapshot, timing?.lifecycleTimestamps)
        : live !== null
          ? liveLifecycleItems(live.lifecycle, live.lifecycleTimestamps)
          : [],
    [snapshot, timing, live],
  );
  const scriptMarks = useMemo(() => scriptMarksOf(lifecycleItems), [lifecycleItems]);
  const scriptsDigest = useMemo(
    () => (snapshot?.scripts !== undefined ? digestFromRecord(snapshot.scripts) : digestFromMarks(scriptMarks)),
    [snapshot, scriptMarks],
  );
  const scriptsInPlay = scriptsDigest.runs > 0;
  const [view, setView] = useState<WsSessionView>('timeline');
  const activeView: WsSessionView = scriptsInPlay ? view : 'timeline';

  const metaStrip = (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, paddingLeft: 12 }}>
      {leadingTags}
      {snapshot === null ? (
        <>
          <ConnectionDetailsTooltip rows={detailRows}>
            <Tag color="default" style={livePill} data-testid="ws-session-live-badge">
              {reconnecting
                ? t('workbench.editors.websocket.session.reconnectingBadge')
                : live?.open !== null
                  ? t('workbench.editors.websocket.session.connectedBadge')
                  : t('workbench.editors.websocket.session.connectingBadge')}
            </Tag>
          </ConnectionDetailsTooltip>
          {proxyRouteHasBadge(live?.open?.proxyRoute) && <ProxyRouteTag route={live?.open?.proxyRoute} />}
          <HeldBackTag
            heldBack={live?.open?.held?.heldBack}
            sentAsWritten={live?.open?.held?.sentAsWritten}
            stillOpen
          />
          <WsScriptsTag digest={scriptsDigest} />
        </>
      ) : (
        <>
          {closeTag !== null && <ConnectionDetailsTooltip rows={detailRows}>{closeTag}</ConnectionDetailsTooltip>}
          {proxyRouteHasBadge(snapshot.proxyRoute) && <ProxyRouteTag route={snapshot.proxyRoute} />}
          {authAttributionHasBadge(snapshot.auth) && <AuthAttributionTag auth={snapshot.auth} />}
          {inheritedSettingsHasBadge(snapshot.inheritedSettings) && (
            <InheritedSettingsTag kind="websocket" sources={snapshot.inheritedSettings} />
          )}
          {sentAsWrittenHasBadge(snapshot.sentAsWritten) && <SentAsWrittenTag references={snapshot.sentAsWritten} />}
          <HeldBackTag heldBack={snapshot.heldBack} sentAsWritten={snapshot.sentAsWritten} />
          {snapshot.executedOn !== undefined && <ExecutedOnTag executedOn={snapshot.executedOn} />}
          <WsScriptsTag digest={scriptsDigest} />
          <Dropdown
            trigger={['click']}
            styles={{ root: { minWidth: 180 } }}
            menu={{
              items: [
                // Save Response leads — the HTTP ResponsePanel's menu order.
                ...(onSaveResponse
                  ? [
                      {
                        key: 'save-response',
                        icon: <ExampleChip />,
                        label: (
                          <span data-testid="ws-save-response">
                            {t('workbench.editors.websocket.session.saveResponse')}
                          </span>
                        ),
                        onClick: onSaveResponse,
                      },
                      { type: 'divider' as const },
                    ]
                  : []),
                {
                  key: 'clear',
                  icon: <DeleteOutlined />,
                  label: t('workbench.editors.request.response.clearResponse'),
                  onClick: onClear,
                },
              ],
            }}
          >
            <Button
              size="small"
              type="text"
              icon={<EllipsisOutlined />}
              aria-label={t('workbench.editors.request.response.moreActionsAria')}
              data-testid="ws-session-actions"
            />
          </Dropdown>
        </>
      )}
    </div>
  );

  // A verification failure's remedy — the HTTP error state's offer,
  // above the timeline, shown only once the error row's Trust
  // certificate button asks for it (the row already tells the story;
  // the card is the gesture). A new session closes it.
  const trustHint =
    snapshot?.outcome.kind === 'failed' && snapshot.outcome.hint?.kind === 'trust-certificate'
      ? snapshot.outcome.hint
      : null;
  const [trustOfferOpen, setTrustOfferOpen] = useState(false);
  useEffect(() => {
    if (trustHint === null) setTrustOfferOpen(false);
  }, [trustHint]);
  const items = snapshot?.messages ?? live?.items ?? [];
  const count = snapshot?.messages.length ?? live?.count ?? 0;
  const timestamps = snapshot !== null ? timing?.messageTimestamps : live?.timestamps;

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        minWidth: 0,
        background: token.colorBgContainer,
        position: 'relative',
      }}
      data-testid="ws-session-pane"
    >
      <SendPulseBar
        {...(pulse ?? wsSessionPulse(live, snapshot, timing, reconnecting, sending))}
        {...(sendFailures !== undefined ? { failures: sendFailures } : {})}
        axis="x"
      />
      {noticeStrip}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '6px 12px',
        }}
      >
        <Text strong style={{ fontSize: 12 }}>
          {title ?? t('workbench.editors.websocket.session.paneTitle')}
        </Text>
        {/* The Scripts view joins only once a hook ran — no teaser
          switch on a scriptless session. */}
        {scriptsInPlay && (
          <Segmented
            size="small"
            value={activeView}
            onChange={(next) => setView(next as WsSessionView)}
            options={[
              {
                value: 'timeline',
                label: (
                  <span data-testid="ws-session-view-timeline">
                    {t('workbench.editors.websocket.session.view.timeline')}
                  </span>
                ),
              },
              {
                value: 'scripts',
                label: (
                  <span data-testid="ws-session-view-scripts">
                    {t('workbench.editors.websocket.session.view.scripts')}
                  </span>
                ),
              },
            ]}
            style={{ marginLeft: 12 }}
            data-testid="ws-session-view"
          />
        )}
        <span style={{ marginLeft: 'auto', display: 'inline-flex' }}>{metaStrip}</span>
      </div>
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          padding: '8px 12px',
          minHeight: 0,
        }}
      >
        {activeView === 'scripts' && <WsScriptsView marks={scriptMarks} marksCapped={scriptsDigest.marksCapped} />}
        {activeView === 'timeline' && trustHint !== null && trustOfferOpen && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 4 }}>
            <TrustCertificateOffer hint={trustHint} {...(onReconnect !== undefined ? { onResend: onReconnect } : {})} />
            <Button
              size="small"
              type="text"
              icon={<CloseOutlined style={{ fontSize: 11 }} />}
              onClick={() => setTrustOfferOpen(false)}
              aria-label={t('shared.action.close')}
              data-testid="ws-session-trust-offer-close"
            />
          </div>
        )}
        <div
          style={{ flex: 1, minHeight: 120, display: 'flex', flexDirection: 'column' }}
          hidden={activeView !== 'timeline'}
        >
          <WsMessageTimeline
            items={items}
            count={count}
            {...(timestamps !== undefined ? { timestamps } : {})}
            lifecycle={lifecycle}
            lifecycleItems={lifecycleItems}
            droppedMessages={snapshot?.droppedMessages ?? 0}
            {...(flavor !== undefined ? { flavor } : {})}
            {...(listenedEvents !== undefined ? { listenedEvents } : {})}
            {...(onSaveMessage !== undefined ? { onSaveMessage } : {})}
            {...(trustHint !== null ? { onTrustCertificate: () => setTrustOfferOpen((open) => !open) } : {})}
            trustOfferOpen={trustOfferOpen}
          />
        </div>
      </div>
    </div>
  );
};

export default WsSessionPane;
