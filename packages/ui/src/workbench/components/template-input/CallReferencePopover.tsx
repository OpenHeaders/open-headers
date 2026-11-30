/**
 * CallReferencePopover — the readout a `{{call.…}}` token opens on
 * hover. A value of the call a mock answers is no variable: nothing
 * stores it, so there is no value to show, nothing to edit and nothing
 * to create. The card says what the reference is where it stands:
 *
 *   in a mock's answer, naming a value a call has — which value, and
 *     that each call fills it in;
 *   in a mock's answer, naming none — that it stays as written;
 *   anywhere else — that a call is read only in a mock's answer.
 *
 * Mounted by `VariablePopoverHost` for a reference of the call, so the
 * hover grace and the dismissal are the variable popover's.
 */

import { parseCallMember } from '@openheaders/core/mock';
import { parseReference } from '@openheaders/core/variables';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { usePopoverPlacement } from '@openheaders/ui/shared/popover';
import { Tag, theme } from 'antd';
import type React from 'react';
import { CALL_MEMBER_LABEL } from '../shared/call-member-labels';
import { scopeBadge } from '../shared/scope-colors';

export interface CallReferencePopoverProps {
  anchorEl: HTMLElement;
  /** The text between the braces, e.g. `call.headers.X-Plan`. */
  reference: string;
  /** The token stands in a mock's answer. */
  mockAnswer: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: (e: React.MouseEvent) => void;
  /** Host-controlled visibility for the open/close transition. */
  visible?: boolean;
}

const POPOVER_WIDTH = 320;

const CallReferencePopover: React.FC<CallReferencePopoverProps> = ({
  anchorEl,
  reference,
  mockAnswer,
  onMouseEnter,
  onMouseLeave,
  visible = true,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { position, popoverRef, measured } = usePopoverPlacement(anchorEl, POPOVER_WIDTH);
  const parsed = parseReference(reference);
  const member = parsed.ok ? parseCallMember(parsed.ref.name) : null;

  return (
    <div
      ref={popoverRef as React.RefCallback<HTMLDivElement>}
      role="dialog"
      data-variable-popover-root=""
      data-testid="oh-call-reference-popover"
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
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
            maxWidth: 280,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {`{{${reference.trim()}}}`}
        </span>
      </div>
      {mockAnswer && member !== null ? (
        <>
          <span
            data-testid="oh-call-reference-member"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11 }}
          >
            {scopeBadge('call', 14)}
            {t(CALL_MEMBER_LABEL[member.kind])}
          </span>
          <div style={{ marginTop: 6, fontSize: 11, color: token.colorTextSecondary }}>
            {t('shared.templateInput.call.filledByCall')}
          </div>
        </>
      ) : (
        <Tag
          color="default"
          data-testid="oh-call-reference-unread"
          style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}
        >
          {mockAnswer ? t('shared.templateInput.call.noMember') : t('shared.resolutionHint.callOutOfContext')}
        </Tag>
      )}
    </div>
  );
};

export default CallReferencePopover;
