/**
 * ScheduleExample — what a kind of schedule does, under its fields in
 * the header's schedule list (the workflow runs plan, Decisions log,
 * S43): the app's example card with the kind's slice lit, the same run
 * drawn as a line of time, and the kind's one sentence.
 *
 * The line is not to scale — a lead of seconds before an expiry an hour
 * away would put the two marks on one point.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { formatDurationMs } from '@openheaders/ui/shared/combo-knob';
import { ExampleCard } from '@openheaders/ui/shared/info-popover';
import type React from 'react';
import { useMemo } from 'react';
import { type ScheduledPolicy, scheduleExampleOf } from './schedule-example';

const ScheduleExample: React.FC<{ policy: ScheduledPolicy }> = ({ policy }) => {
  const t = useT();
  const { lines, lit, timeline } = useMemo(() => scheduleExampleOf(policy, new Date()), [policy]);
  const says =
    policy.kind === 'interval'
      ? t('workbench.editors.live.refreshPolicy.intervalSays', { interval: formatDurationMs(policy.seconds * 1_000) })
      : policy.kind === 'expires-in'
        ? t('workbench.editors.live.refreshPolicy.expiresInSays', { lead: policy.leadSeconds })
        : t('workbench.editors.live.refreshPolicy.expiresAtSays', { lead: policy.leadSeconds });

  return (
    <div className="oh-wf-schedule-example" data-testid="wf-schedule-example" data-kind={policy.kind}>
      <ExampleCard caption={t('workbench.editors.live.refreshPolicy.exampleCaption')} lines={lines} lit={lit} />
      <div
        className={
          timeline.expiry === undefined ? 'oh-wf-schedule-line' : 'oh-wf-schedule-line oh-wf-schedule-line--expiry'
        }
        data-testid="wf-schedule-line"
      >
        <span className="oh-wf-schedule-line-axis" />
        <span className="oh-wf-schedule-line-span" />
        <span className="oh-wf-schedule-line-mark oh-wf-schedule-line-mark--run" />
        <span className="oh-wf-schedule-line-mark oh-wf-schedule-line-mark--next" />
        <span className="oh-wf-schedule-line-word oh-wf-schedule-line-word--run">{timeline.run}</span>
        <span className="oh-wf-schedule-line-word oh-wf-schedule-line-word--next">{timeline.next}</span>
        {timeline.expiry !== undefined && (
          <>
            <span className="oh-wf-schedule-line-lead" />
            <span className="oh-wf-schedule-line-mark oh-wf-schedule-line-mark--expires" />
            <span className="oh-wf-schedule-line-word oh-wf-schedule-line-word--expires">
              {timeline.expiry.expires}
            </span>
            <span className="oh-wf-schedule-line-word oh-wf-schedule-line-word--lead">{timeline.expiry.lead}</span>
          </>
        )}
      </div>
      <div className="oh-wf-schedule-says" data-testid="wf-schedule-says">
        {says}
      </div>
    </div>
  );
};

export default ScheduleExample;
