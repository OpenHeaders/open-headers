/**
 * Structured-error list shown below the in-context variable rows. Each
 * entry renders `{{reference}}` + a tag for the failure reason + the
 * keyed fix hint (`resolutionHint` over the resolver's structured
 * fields) — this is a rendering layer only. A `{{live.…}}` reference
 * says what fills it and where that stands, as its popover does; one
 * that only waits for a value — a live variable with none yet, and in a
 * request a step's capture — wears the warning tone, not the error's,
 * and a list of nothing else is headed in it.
 */

import { ExclamationCircleOutlined } from '@ant-design/icons';
import { liveNameOfReference } from '@openheaders/core/live';
import { hasNoValueYet, type ResolutionError } from '@openheaders/core/variables';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { resolutionHint } from '@openheaders/ui/shared/variables';
import { Tag, Tooltip, Typography, theme } from 'antd';
import { LiveReferenceIssue } from '../../live/LiveReferenceIssue';

const { Text } = Typography;

const REASON_TAG_COLOR: Record<ResolutionError['reason'], string> = {
  unresolved: 'error',
  'unset-in-scope': 'warning',
  'unknown-namespace': 'magenta',
  'step-out-of-context': 'volcano',
  'call-out-of-context': 'volcano',
  'live-no-value': 'warning',
  empty: 'default',
  'invalid-resolved-value': 'warning',
  'secret-authorization-required': 'warning',
  'secret-not-found': 'error',
  'secret-unavailable': 'warning',
  'secret-broker-unreachable': 'warning',
};

const REASON_TAG_LABEL: Record<ResolutionError['reason'], MessageKey> = {
  unresolved: 'workbench.variables.panel.errors.reason.unresolved',
  'unset-in-scope': 'workbench.variables.panel.errors.reason.unsetInScope',
  'unknown-namespace': 'workbench.variables.panel.errors.reason.unknownNamespace',
  'step-out-of-context': 'workbench.variables.panel.errors.reason.stepOutOfContext',
  'call-out-of-context': 'workbench.variables.panel.errors.reason.callOutOfContext',
  'live-no-value': 'workbench.variables.panel.errors.reason.liveNoValue',
  empty: 'workbench.variables.panel.errors.reason.empty',
  'invalid-resolved-value': 'workbench.variables.panel.errors.reason.invalidResolvedValue',
  'secret-authorization-required': 'workbench.variables.panel.errors.reason.secretAuthorizationRequired',
  'secret-not-found': 'workbench.variables.panel.errors.reason.secretNotFound',
  'secret-unavailable': 'workbench.variables.panel.errors.reason.secretUnavailable',
  'secret-broker-unreachable': 'workbench.variables.panel.errors.reason.secretBrokerUnreachable',
};

interface ResolutionErrorListProps {
  errors: ResolutionError[];
  /** Which unresolved references wait for a value and are no miss, where the entity stands. */
  waits?: (error: ResolutionError) => boolean;
}

export function ResolutionErrorList({ errors, waits = hasNoValueYet }: ResolutionErrorListProps) {
  const { token } = theme.useToken();
  const t = useT();
  // A list of nothing but references that wait is headed in their ink (`template-input.css`).
  const noValueOnly = errors.every((error) => waits(error));
  return (
    <div style={{ marginTop: 14, paddingTop: 10, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
      <Text
        strong
        className={noValueOnly ? 'oh-ref-no-value-word' : undefined}
        style={{ fontSize: 11, display: 'block', marginBottom: 6, ...(noValueOnly ? {} : { color: token.colorError }) }}
      >
        <ExclamationCircleOutlined style={{ marginRight: 4 }} />
        {t('workbench.variables.panel.errors.title', { count: errors.length })}
      </Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {errors.map((e) => (
          <ResolutionErrorRow key={e.reference} error={e} noValue={waits(e)} />
        ))}
      </div>
    </div>
  );
}

function ResolutionErrorRow({ error, noValue }: { error: ResolutionError; noValue: boolean }) {
  const { token } = theme.useToken();
  const t = useT();
  const liveName = liveNameOfReference(error.reference);
  return (
    <div
      data-testid="oh-resolution-issue"
      data-reason={error.reason}
      style={{
        padding: '6px 8px',
        background: noValue ? token.colorWarningBg : token.colorErrorBg,
        border: `1px solid ${noValue ? token.colorWarningBorder : token.colorErrorBorder}`,
        borderRadius: 4,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
        <Tooltip title={t('workbench.variables.panel.errors.referenceTooltip')}>
          <Text code style={{ fontSize: 11 }}>
            {`{{${error.reference}}}`}
          </Text>
        </Tooltip>
        <Tag color={noValue ? 'warning' : REASON_TAG_COLOR[error.reason]} style={{ fontSize: 10, margin: 0 }}>
          {t(REASON_TAG_LABEL[error.reason])}
        </Tag>
      </div>
      {liveName !== null ? (
        <LiveReferenceIssue name={liveName} />
      ) : (
        <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>
          {resolutionHint(t, error)}
        </Text>
      )}
    </div>
  );
}
