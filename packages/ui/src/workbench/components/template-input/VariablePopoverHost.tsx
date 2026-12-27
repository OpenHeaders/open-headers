/**
 * VariablePopoverHost — single popover instance shared across every
 * `TemplateInput` on the page.
 *
 * Uses the generic `createHoverPopoverHost` factory so the host's
 * lifecycle (hover-grace, click-out via `useDismiss`, fresh mount per
 * session) is shared with the rule popover host instead of being
 * duplicated. This file specializes only the state shape, the
 * identity key, and the popover body.
 *
 * Workbench, popup, and devpanel apps each wrap their tree in
 * `<VariablePopoverProvider>` so any `TemplateInput` they render gets
 * the shared host. A TemplateInput rendered outside a provider
 * gracefully degrades — `useVariablePopover()` returns a noop, no
 * popover appears, but typing still works.
 */

import { mockKeyOfReference } from '@openheaders/core/mock';
import { parseReference } from '@openheaders/core/variables';
import { createHoverPopoverHost, type HoverPopoverBodyProps } from '@openheaders/ui/shared/popover';
import type React from 'react';
import { RequestMockReferences, type StatedRequest } from '../mock/mock-references';
import CallReferencePopover from './CallReferencePopover';
import LiveReferencePopover from './LiveReferencePopover';
import MockReferencePopover from './MockReferencePopover';
import PathParamHoverPopover from './PathParamHoverPopover';
import { classifyCallReference } from './use-ref-classifier';
import VariableHoverPopover from './VariableHoverPopover';

/** A `{{reference}}` token's session — the default kind. */
interface ReferencePopoverState {
  kind?: 'reference';
  anchorEl: HTMLElement;
  reference: string;
  collectionId?: string;
  /** The token stands in a mock's answer — where a reference to a
   *  value of the call is read. */
  mockAnswer?: boolean;
  /** The token stands where a request is written — what a mock's
   *  reference is read against. The host is drawn outside every editor,
   *  so the opener hands over the statement it stands under. */
  request?: StatedRequest;
  /** Focus the value input on open — set by deliberate opens (the create
   *  flow), omitted for hover opens. */
  autoFocus?: boolean;
}

/** A `:name` path token's session (the HTTP URL bar): the row's value
 *  and the bar's writer. The two kinds share the one host so a hover on
 *  either token closes the other's popover. */
interface PathParamPopoverState {
  kind: 'path-param';
  anchorEl: HTMLElement;
  name: string;
  value: string;
  onSave: (name: string, value: string) => void;
  collectionId?: string;
  /** The request the bar belongs to: the row's value is a field of it. */
  request?: StatedRequest;
}

export type VariablePopoverState = ReferencePopoverState | PathParamPopoverState;

const POPOVER_INSIDE_SELECTORS: ReadonlyArray<string> = [
  '[data-variable-popover-root]',
  // TemplateInput's suggestion popover portals to `document.body`,
  // so its clicks would otherwise count as "outside" the variable
  // popover root and close it on suggestion-row click.
  '.oh-template-popover-anchor',
  '.ant-dropdown',
  '.ant-tooltip',
  '.ant-popover',
  '.ant-select-dropdown',
  '.ant-message',
];

/** A card that reads a request's mocks, under the statement its opener stood under. */
function underRequest(request: StatedRequest | undefined, card: React.ReactElement): React.ReactElement {
  if (request === undefined) return card;
  return (
    <RequestMockReferences workspaceId={request.workspaceId} place={request.place}>
      {card}
    </RequestMockReferences>
  );
}

const requestIdentity = (request: StatedRequest | undefined): string =>
  request === undefined ? '' : `${request.workspaceId ?? ''}@${request.place ?? ''}`;

function VariablePopoverBody({
  state,
  onClose,
  onMouseEnter,
  onMouseLeave,
  visible,
}: HoverPopoverBodyProps<VariablePopoverState>) {
  if (state.kind === 'path-param') {
    return underRequest(
      state.request,
      <PathParamHoverPopover
        anchorEl={state.anchorEl}
        name={state.name}
        value={state.value}
        onSave={state.onSave}
        collectionId={state.collectionId}
        onClose={onClose}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        visible={visible}
      />,
    );
  }
  // A value of the call is no variable: its own readout, never the
  // variable popover's value, edit and create.
  if (classifyCallReference(state.reference) !== null) {
    return (
      <CallReferencePopover
        anchorEl={state.anchorEl}
        reference={state.reference}
        mockAnswer={state.mockAnswer === true}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        visible={visible}
      />
    );
  }
  // A mock's address is read from what runs, not kept in a scope: its
  // own card, which names the mock and starts it.
  const mockKey = mockKeyOfReference(state.reference);
  if (mockKey !== null) {
    return underRequest(
      state.request,
      <MockReferencePopover
        anchorEl={state.anchorEl}
        reference={state.reference}
        mockKey={mockKey}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        visible={visible}
      />,
    );
  }
  // A live value is made by a workflow's run, not kept in a scope: its
  // own card, which names the workflow and runs it.
  const parsed = parseReference(state.reference);
  if (parsed.ok && parsed.ref.namespace === 'live') {
    return (
      <LiveReferencePopover
        anchorEl={state.anchorEl}
        reference={state.reference}
        name={parsed.ref.name}
        onClose={onClose}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        visible={visible}
      />
    );
  }
  return (
    <VariableHoverPopover
      anchorEl={state.anchorEl}
      reference={state.reference}
      collectionId={state.collectionId}
      autoFocus={state.autoFocus}
      onClose={onClose}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      visible={visible}
    />
  );
}

const host = createHoverPopoverHost<VariablePopoverState>({
  identity: (s) =>
    s.kind === 'path-param'
      ? `path-param:${s.name}|${requestIdentity(s.request)}`
      : `${s.reference}|${s.collectionId ?? ''}|${s.mockAnswer ? 'answer' : ''}|${requestIdentity(s.request)}`,
  insideSelectors: POPOVER_INSIDE_SELECTORS,
  Body: VariablePopoverBody,
});

export const VariablePopoverProvider = host.Provider;
export const useVariablePopover = host.useApi;
