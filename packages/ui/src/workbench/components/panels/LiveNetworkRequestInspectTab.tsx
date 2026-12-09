/**
 * LiveNetworkRequestInspectTab — a live browser request opened as a
 * main editor tab (mode `live-network-request-inspect`). Thin binding
 * of the panel-package request detail to the QUALIFIED lifecycle
 * lifeline for the watched `(nodeId, tabId)` partition. The detail is a
 * reader of that partition's shared view — the same one the Traffic
 * list reads — so opening it replays nothing, and alone it keeps the
 * partition open (the tab stays live with the tool window closed).
 */

import { hasCapability } from '@openheaders/core/capabilities';
import { qualifiedLifecyclePortName } from '@openheaders/core/request-lifecycle';
import type React from 'react';
import { useMemo } from 'react';
import { NetworkCaptureRequestDetail, type WireJoinSeam } from '../../../panel/components/NetworkCaptureView';
import { type BodyCaptureOffer, BodyCaptureControlContext } from '../../../panel/data/body-capture-control';
import PeerTabDebugControls from './PeerTabDebugControls';

export interface LiveNetworkRequestInspectTabProps {
  nodeId: string;
  tabId: number;
  requestId: string;
}

const LiveNetworkRequestInspectTab: React.FC<LiveNetworkRequestInspectTabProps> = ({ nodeId, tabId, requestId }) => {
  const portName = useMemo(() => (id: number) => qualifiedLifecyclePortName(id, nodeId), [nodeId]);
  // Wire-join (Phase 6): on a host that runs the wire capture, the
  // detail derives the same merged rows the Traffic Monitor list shows.
  // The tab knows no display title — the seen record keeps a labelled
  // entry over this unlabelled one.
  const wireJoin = useMemo<WireJoinSeam | undefined>(
    () => (hasCapability('proxyCapture') ? { mode: 'browser', nodeId, sourceLabel: null } : undefined),
    [nodeId],
  );
  // A request recorded with the tab's DevTools closed has no content to
  // show; its notice offers the owning browser's Debug mode for this tab.
  const captureOffer = useMemo<BodyCaptureOffer>(
    () => ({ control: <PeerTabDebugControls nodeId={nodeId} tabId={tabId} /> }),
    [nodeId, tabId],
  );
  return (
    <BodyCaptureControlContext.Provider value={captureOffer}>
      <NetworkCaptureRequestDetail tabId={tabId} portName={portName} requestId={requestId} wireJoin={wireJoin} />
    </BodyCaptureControlContext.Provider>
  );
};

export default LiveNetworkRequestInspectTab;
