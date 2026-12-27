/**
 * MockReferencePopover — the card a `{{mock.<key>}}` token opens on
 * hover. A mock's address is stored nowhere and typed by nobody, so the
 * card is not the variable popover's value-and-save: it names the mock
 * the key belongs to, says in one line where the reference stands — the
 * address a send dials, or the one thing between the reference and an
 * address — and offers the one act that moves it: Start, for a mock
 * that does not run.
 *
 * Start goes where the mock's own tab sends it: this device's pick for
 * the mock, else the one place that runs mocks from here. Where that is
 * the workspace's server the card follows the server's answers
 * (`useVariableOffers`), so one who may not run a mock there reads the
 * line with no Start. What kept a Start from taking is one sentence. A
 * send never starts a mock, and no mock is made from here.
 *
 * The card reads the request it was opened from (`useMockReferences`,
 * stated around it by the host): under none, no request is written
 * where the token stands, and the card says only that.
 *
 * Mounted by `VariablePopoverHost` for a reference of the `mock`
 * namespace, so the hover grace and the dismissal are the variable
 * popover's.
 */

import { type MockReferenceState, mockReferenceStateOf, type ReferencedMock } from '@openheaders/core/mock';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { usePopoverPlacement } from '@openheaders/ui/shared/popover';
import { Tag, Typography, theme } from 'antd';
import type React from 'react';
import { useRequestExecutionPlaces } from '../../execution-place/local-place';
import { useExecutionPlace } from '../../execution-place/useExecutionPlace';
import { mockRunOffersAt } from '../../offers/mock-run-offers';
import { useVariableOffers } from '../../offers/VariableOffersContext';
import { MockRunButton } from '../mock/MockRunControls';
import { mockReferenceFace } from '../mock/mock-reference-face';
import { useMockReferences } from '../mock/mock-references';
import { mockRunFailureSentence } from '../mock/mock-run-words';
import { useMockRun } from '../mock/use-mock-run';
import { scopeBadge } from '../shared/scope-colors';
import { mockDot } from '../sidebar/icons';

export interface MockReferencePopoverProps {
  anchorEl: HTMLElement;
  /** The text between the braces, e.g. `mock.notes`. */
  reference: string;
  /** The key the reference names a mock by. */
  mockKey: string;
  onMouseEnter?: () => void;
  onMouseLeave?: (e: React.MouseEvent) => void;
  /** Host-controlled visibility for the open/close transition. */
  visible?: boolean;
}

const POPOVER_WIDTH = 340;

/** Start, where it is the person's to press: the place takes a mock and answers them. */
const MockReferenceStart: React.FC<{ workspaceId: string | null; mockUid: string }> = ({ workspaceId, mockUid }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { mockAtServer } = useVariableOffers();
  const places = useRequestExecutionPlaces(workspaceId);
  const place = useExecutionPlace({ kind: 'mock', preference: places.placeOf(mockUid) ?? 'auto' });
  const run = useMockRun(workspaceId, mockUid, place.target);
  if (place.state !== 'ready' || !mockRunOffersAt(place, mockAtServer).run) return null;
  return (
    <>
      {run.failure !== null && (
        <div data-testid="oh-mock-reference-failure" style={{ marginTop: 6, fontSize: 11, color: token.colorError }}>
          {mockRunFailureSentence(run.failure, t)}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
        <MockRunButton
          running={false}
          busy={run.busy}
          blocked={false}
          onStart={() => void run.start()}
          onStop={() => void run.stop()}
        />
      </div>
    </>
  );
};

/** What the card says of a reference where a request is written. */
const MockReferenceStanding: React.FC<{
  state: MockReferenceState<ReferencedMock>;
  workspaceId: string | null;
}> = ({ state, workspaceId }) => {
  const { token } = theme.useToken();
  const t = useT();
  const face = mockReferenceFace(state, t);
  const lineColor = face.tone === 'warning' ? token.colorWarning : token.colorTextSecondary;
  return (
    <>
      {state.kind !== 'no-mock' && (
        <span
          data-testid="oh-mock-reference-mock"
          style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 11 }}
        >
          {scopeBadge('mock', 14)}
          {state.mock.name}
        </span>
      )}
      {face.tone === 'address' ? (
        <span
          data-testid="oh-mock-reference-line"
          style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}
        >
          {mockDot(true)}
          <Typography.Text copyable={{ tooltips: false }} style={{ fontSize: 12, fontFamily: token.fontFamilyCode }}>
            {face.line}
          </Typography.Text>
        </span>
      ) : (
        <div data-testid="oh-mock-reference-line" style={{ marginTop: 6, fontSize: 11, color: lineColor }}>
          {face.line}
        </div>
      )}
      {state.kind !== 'no-mock' && face.act === 'start' && (
        <MockReferenceStart workspaceId={workspaceId} mockUid={state.mock.uid} />
      )}
    </>
  );
};

const MockReferencePopover: React.FC<MockReferencePopoverProps> = ({
  anchorEl,
  reference,
  mockKey,
  onMouseEnter,
  onMouseLeave,
  visible = true,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const references = useMockReferences();
  const { position, popoverRef, measured } = usePopoverPlacement(anchorEl, POPOVER_WIDTH);
  const state = references === null ? null : mockReferenceStateOf(references.states, mockKey);

  return (
    <div
      ref={popoverRef as React.RefCallback<HTMLDivElement>}
      role="dialog"
      data-variable-popover-root=""
      data-testid="oh-mock-reference-popover"
      data-state={state === null ? 'out-of-context' : state.kind}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{
        position: 'fixed',
        top: position.top,
        left: position.left,
        width: POPOVER_WIDTH,
        zIndex: 1080,
        background: token.colorBgElevated,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        boxShadow: token.boxShadowSecondary,
        padding: 12,
        opacity: measured && visible ? 1 : 0,
        pointerEvents: measured ? undefined : 'none',
        transform: measured && visible ? 'scale(1)' : 'scale(0.96)',
        transformOrigin: `${position.side === 'above' ? 'bottom' : 'top'} left`,
        transition: 'opacity 120ms ease-out, transform 120ms ease-out',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: '2px 8px',
          borderRadius: 4,
          background: token.colorPrimaryBg,
          color: token.colorPrimary,
          border: `1px solid ${token.colorPrimaryBorder}`,
          fontFamily: token.fontFamilyCode,
          fontSize: 12,
          maxWidth: 300,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {`{{${reference.trim()}}}`}
      </span>
      {references === null || state === null ? (
        <div style={{ marginTop: 8 }}>
          <Tag
            color="default"
            data-testid="oh-mock-reference-unread"
            style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}
          >
            {t('shared.resolutionHint.mockOutOfContext')}
          </Tag>
        </div>
      ) : (
        <MockReferenceStanding state={state} workspaceId={references.workspaceId} />
      )}
    </div>
  );
};

export default MockReferencePopover;
