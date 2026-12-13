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
 *   - A record is written an entry at a time, so a toast still on the
 *     page takes in what is heard after it went up: it says all of it,
 *     as one, and so does its line in the timeline.
 *   - A toast of a workspace that left this host's list is taken down,
 *     its line in the timeline with it: its Show has nowhere to go.
 */

import type { NotAcceptedEntry } from '@openheaders/core/sync';
import {
  getActiveExtensionWorkspaceSyncMirror,
  getNotAcceptedSyncMirrorForWorkspace,
  onNotAcceptedRecordTold,
} from '@openheaders/ui/context';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { dismissByKey, pushNotification } from '@openheaders/ui/shared/notifications';
import { App as AntApp, Button, theme } from 'antd';
import { useCallback, useEffect, useRef } from 'react';
import {
  joinNotAcceptedTellings,
  type NotAcceptedTelling,
  notAcceptedTellingOf,
} from '../components/panels/not-accepted/telling';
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

/** What a workspace's toast says while it is on the page, and the key of its line in the timeline. */
interface StandingTelling {
  telling: NotAcceptedTelling;
  timelineKey: string;
}

const pageInFront = (): boolean => document.visibilityState === 'visible';
const toastKeyOf = (workspaceId: string): string => `not-accepted-told-${workspaceId}`;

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

  const standing = useRef(new Map<string, StandingTelling>());

  const tell = useCallback(
    (workspaceId: string, entries: readonly NotAcceptedEntry[]): void => {
      const workspace = getActiveExtensionWorkspaceSyncMirror()
        .liveWorkspaces()
        .find((row) => row.id === workspaceId);
      if (!workspace) return;
      const heard = notAcceptedTellingOf(workspaceId, entries, readNotAcceptedTold());
      if (heard === null) return;
      markNotAcceptedTold(heard.marks);

      const before = standing.current.get(workspaceId);
      const telling = before ? joinNotAcceptedTellings(before.telling, heard) : heard;
      const timelineKey = `not-accepted-told:${workspaceId}:${telling.refusedAt}`;
      if (before) dismissByKey(before.timelineKey);
      standing.current.set(workspaceId, { telling, timelineKey });

      const keptCopy = telling.kind === 'kept-copy';
      const count = telling.items.length;
      const toastKey = toastKeyOf(workspaceId);
      const onShow = (): void => void show(workspaceId);
      notification.warning({
        key: toastKey,
        ...workspaceToast(
          keptCopy
            ? t('workbench.activityFeed.notAccepted.told.copyTitle')
            : t('workbench.activityFeed.notAccepted.told.title', { count }),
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
              standing.current.delete(workspaceId);
              notification.destroy(toastKey);
            }}
          >
            {t('workbench.activityFeed.notAccepted.told.show')}
          </Button>
        ),
        duration: 8,
        onClose: () => standing.current.delete(workspaceId),
      });
      pushNotification({
        severity: 'warning',
        title: keptCopy
          ? t('workbench.activityFeed.notAccepted.told.copyNotifTitle', { name: workspace.name })
          : t('workbench.activityFeed.notAccepted.told.notifTitle', { count, name: workspace.name }),
        description: keptCopy
          ? t('workbench.activityFeed.notAccepted.told.copyNotifBody')
          : t('workbench.activityFeed.notAccepted.told.notifBody'),
        dedupeKey: timelineKey,
        actions: [{ label: t('workbench.activityFeed.notAccepted.told.show'), run: onShow }],
      });
    },
    [notification, show, t, token],
  );

  useEffect(() => {
    const list = getActiveExtensionWorkspaceSyncMirror();
    const takeDownWhatLeft = (): void => {
      const held = new Set(list.liveWorkspaces().map((row) => row.id));
      for (const [workspaceId, { timelineKey }] of standing.current) {
        if (held.has(workspaceId)) continue;
        standing.current.delete(workspaceId);
        notification.destroy(toastKeyOf(workspaceId));
        dismissByKey(timelineKey);
      }
    };
    return list.subscribeMirror(takeDownWhatLeft);
  }, [notification]);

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
