/**
 * What a list of unresolved references says of a `{{live.…}}` one: the
 * workflow that fills it and where that stands, in the words of the
 * reference's own popover. It offers no act — the popover runs the
 * workflow.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useLiveReference } from '@openheaders/ui/shared/hooks/variables/useLiveReference';
import { theme } from 'antd';
import { LiveFilledBy } from './LiveFilledBy';
import { liveReferenceFace } from './live-reference-face';

interface LiveReferenceIssueProps {
  /** The reference's name, without its namespace. */
  name: string;
}

export function LiveReferenceIssue({ name }: LiveReferenceIssueProps) {
  const t = useT();
  const { token } = theme.useToken();
  const { state, activeEnvironmentName } = useLiveReference(name);
  const face = liveReferenceFace(state, activeEnvironmentName, t);
  const color =
    face.tone === 'error' ? token.colorError : face.tone === 'warning' ? token.colorWarning : token.colorTextSecondary;

  return (
    <div data-testid="oh-live-reference-issue" data-state={state.kind} style={{ display: 'grid', gap: 2 }}>
      {state.kind !== 'no-variable' && state.workflow !== null && (
        <LiveFilledBy workflow={state.workflow} stepId={state.variable.stepId} />
      )}
      <span data-testid="oh-live-reference-issue-line" style={{ fontSize: 11, color }}>
        {face.line}
      </span>
    </div>
  );
}
