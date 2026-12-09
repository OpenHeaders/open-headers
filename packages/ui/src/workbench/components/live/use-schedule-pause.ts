/**
 * A press of a workflow's Pause or Resume (the workflow runs plan,
 * Decisions log, S57, S58 and S83): the act is applied at once, in the
 * workspace the surface shows — never a draft edit — and a press that
 * could not be applied says so once. What the surface draws follows the
 * workflow itself, so a press that went through needs no word.
 *
 * The surface hands in whether the person may pause: it draws the
 * control only then, and a press made without it writes nothing.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { applyLiveWorkflowSchedulePause } from '@openheaders/ui/shared/sync/live-workflow-write-client';
import { App } from 'antd';
import { useCallback, useState } from 'react';

export interface SchedulePausePress {
  /** Between a press and its answer. */
  pressing: boolean;
  /** Pause the workflow's schedule (`paused`), or resume it. */
  press: (workflowUid: string, paused: boolean) => Promise<void>;
}

export function useSchedulePause(workspaceId: string | null | undefined, mayPause: boolean): SchedulePausePress {
  const t = useT();
  const { message } = App.useApp();
  const [pressing, setPressing] = useState(false);

  const press = useCallback(
    async (workflowUid: string, paused: boolean) => {
      if (!workspaceId || !mayPause) return;
      setPressing(true);
      const applied = await applyLiveWorkflowSchedulePause(workflowUid, paused, {
        workspaceId,
        surfaceId: 'workbench',
      }).then(
        (result) => result.ok,
        () => false,
      );
      setPressing(false);
      if (!applied) {
        message.error(
          t(paused ? 'workbench.editors.live.status.pauseFailed' : 'workbench.editors.live.status.resumeFailed'),
        );
      }
    },
    [workspaceId, mayPause, message, t],
  );

  return { pressing, press };
}
