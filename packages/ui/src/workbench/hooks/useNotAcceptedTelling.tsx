/**
 * useNotAcceptedTelling — this page says what the server did not accept
 * (the Permissions plan, section 5).
 *
 * The telling is read from the "Not accepted" records, never from a
 * refusal as it happens: every entry a record holds that this browser
 * has not yet said is said once — a corner toast with Show, and the
 * same in the Notifications timeline.
 *
 *   - The page reads the record of the workspace it shows, so a refusal
 *     that came with no page open is said when a page next shows that
 *     workspace.
 *   - It hears every workspace's record as the host writes it, so a
 *     refusal in a workspace the page does not show is said at once,
 *     that workspace named.
 *   - Show takes the page to the workspace, where it shows another, and
 *     opens Activity on its "Not accepted" list.
 *   - A page that is not in front waits until it is: a toast nobody saw
 *     would spend the telling.
 */

import type { NotAcceptedEntry } from '@openheaders/core/sync';
import {
  getActiveExtensionWorkspaceSyncMirror,
  getNotAcceptedSyncMirrorForWorkspace,
  onNotAcceptedRecordTold,
} from '@openheaders/ui/context';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { pushNotification } from '@openheaders/ui/shared/notifications';
import { App as AntApp, Button, theme } from 'antd';
import { useCallback, useEffect, useRef } from 'react';
import { notAcceptedTellingOf } from '../components/panels/not-accepted/telling';
import { markNotAcceptedTold, readNotAcceptedTold } from '../components/panels/not-accepted/told-on-this-browser';
import { workspaceToast } from '../components/workspace/workspace-toast';
import { postNotAcceptedReveal } from '../data/not-accepted-reveal';
import type { SwitchWorkspace } from './useSwitchWorkspaceWithDraftGuard';

interface UseNotAcceptedTellingArgs {
  /** The workspace this page shows. */
  shownWorkspaceId: string | null;
  /** This page's own switch, which asks first where a tab has unsaved edits. */
  switchWorkspace: SwitchWorkspace;
}

const pageInFront = (): boolean => document.visibilityState === 'visible';

export function useNotAcceptedTelling({ shownWorkspaceId, switchWorkspace }: UseNotAcceptedTellingArgs): void {
  const t = useT();
  const { token } = theme.useToken();
  const { notification } = AntApp.useApp();

  // A Show is pressed long after its telling: it reads the page as it is then.
  const page = useRef({ shownWorkspaceId, switchWorkspace });
  useEffect(() => {
    page.current = { shownWorkspaceId, switchWorkspace };
  }, [shownWorkspaceId, switchWorkspace]);

  const show = useCallback(async (workspaceId: string): Promise<void> => {
    const { shownWorkspaceId: shown, switchWorkspace: switchTo } = page.current;
    if (workspaceId !== shown && !(await switchTo(workspaceId))) return;
    postNotAcceptedReveal(workspaceId);
  }, []);

  const tell = useCallback(
    (workspaceId: string, entries: readonly NotAcceptedEntry[]): void => {
      const workspace = getActiveExtensionWorkspaceSyncMirror()
        .liveWorkspaces()
        .find((row) => row.id === workspaceId);
      if (!workspace) return;
      const telling = notAcceptedTellingOf(workspaceId, entries, readNotAcceptedTold());
      if (telling === null) return;
      markNotAcceptedTold(telling.marks);

      const keptCopy = telling.kind === 'kept-copy';
      const toastKey = `not-accepted-told-${workspaceId}`;
      const onShow = (): void => void show(workspaceId);
      notification.warning({
        key: toastKey,
        ...workspaceToast(
          keptCopy
            ? t('workbench.activityFeed.notAccepted.told.copyTitle')
            : t('workbench.activityFeed.notAccepted.told.title', { count: telling.count }),
          workspace,
          token,
          toastKey,
        ),
        actions: (
          <Button
            type="primary"
            size="small"
            data-testid={`${toastKey}-show`}
            onClick={() => {
              onShow();
              notification.destroy(toastKey);
            }}
          >
            {t('workbench.activityFeed.notAccepted.told.show')}
          </Button>
        ),
        duration: 8,
      });
      pushNotification({
        severity: 'warning',
        title: keptCopy
          ? t('workbench.activityFeed.notAccepted.told.copyNotifTitle', { name: workspace.name })
          : t('workbench.activityFeed.notAccepted.told.notifTitle', { count: telling.count, name: workspace.name }),
        description: keptCopy
          ? t('workbench.activityFeed.notAccepted.told.copyNotifBody')
          : t('workbench.activityFeed.notAccepted.told.notifBody'),
        dedupeKey: `not-accepted-told:${workspaceId}:${telling.refusedAt}`,
        actions: [{ label: t('workbench.activityFeed.notAccepted.told.show'), run: onShow }],
      });
    },
    [notification, show, t, token],
  );

  // What each record held when it was last heard with the page not in front.
  const waiting = useRef(new Map<string, readonly NotAcceptedEntry[]>());
  const hear = useCallback(
    (workspaceId: string, entries: readonly NotAcceptedEntry[]): void => {
      if (pageInFront()) tell(workspaceId, entries);
      else waiting.current.set(workspaceId, entries);
    },
    [tell],
  );

  useEffect(() => {
    const sayWhatWaited = (): void => {
      if (!pageInFront()) return;
      const held = [...waiting.current];
      waiting.current.clear();
      for (const [workspaceId, entries] of held) tell(workspaceId, entries);
    };
    document.addEventListener('visibilitychange', sayWhatWaited);
    return () => document.removeEventListener('visibilitychange', sayWhatWaited);
  }, [tell]);

  useEffect(() => onNotAcceptedRecordTold(hear), [hear]);

  useEffect(() => {
    if (shownWorkspaceId === null) return;
    const mirror = getNotAcceptedSyncMirrorForWorkspace(shownWorkspaceId);
    const read = (): void => hear(shownWorkspaceId, mirror.entries());
    read();
    return mirror.subscribeMirror(read);
  }, [shownWorkspaceId, hear]);
}
