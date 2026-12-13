/**
 * ActivityFeedPanel — Phase C F5.
 *
 * Workspace-wide feed of inbound mutations: every change another peer
 * pushed lands here with classification (create / edit / delete /
 * supersede-local-edit / sensitive-field-rotation /
 * permission-scope-expansion). Rows are grouped by `mutationId` so a
 * single envelope that fans out to a structural kind + one or more
 * highlight kinds renders as one card with multiple chips, never as
 * separate rows.
 *
 * Data flow:
 *   - {@link useActivityFeed} seeds the list via `oh.sync.listActivity`
 *     and live-tails via `bridge.subscribe('activityEntry')`.
 *   - Mark-read fires per-card via an IntersectionObserver in
 *     {@link ActivityFeedCard}: only rows the user actually scrolled
 *     into view (≥50% intersection for ~400ms) flip read. A short
 *     panel-level still exists as a fallback for environments without
 *     IntersectionObserver (jsdom / very old browsers).
 *   - Revert results surface as toasts so failures aren't silent.
 *
 * A second list sits behind a switch: what the person changed on this
 * host and the server did not accept ({@link NotAcceptedList}). The
 * switch is drawn while the workspace's record holds an entry, and
 * stays while the person is on that list.
 */

import { App as AntApp, List, Spin } from 'antd';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ActivityEntry } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { createPanelHeaderWiring, PanelHeader } from '@openheaders/ui/shared/dock-layout';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { useNotAcceptedEntries } from '@openheaders/ui/shared/hooks/readers/useNotAcceptedEntries';
import { useActivityFeed } from '@openheaders/ui/shared/hooks/activity/useActivityFeed';
import { useActivityMutes } from '@openheaders/ui/shared/hooks/activity/useActivityMutes';
import { humanizeRevertReason, useActivityRevert } from '@openheaders/ui/shared/hooks/activity/useActivityRevert';
import { subscribeNotAcceptedReveal, takeNotAcceptedReveal } from '../../data/not-accepted-reveal';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { groupActivityEntriesByMutation } from './activity-feed-group';
import ActivityFeedCard from './ActivityFeedCard';
import ActivityFeedEmpty from './ActivityFeedEmpty';
import ActivitySourceSwitch from './ActivitySourceSwitch';
import NotAcceptedList from './not-accepted/NotAcceptedList';
import { useNotAcceptedApplyAgain } from './not-accepted/useNotAcceptedApplyAgain';
import { useNotAcceptedCopy } from './not-accepted/useNotAcceptedCopy';
import { useNotAcceptedDiscard } from './not-accepted/useNotAcceptedDiscard';
import { useNotAcceptedOpen } from './not-accepted/useNotAcceptedOpen';

interface ActivityFeedPanelProps {
  /** Title-bar `(i)` popover copy. */
  info: InfoPopoverContent;
  onClose: () => void;
  /**
   * Open the entity in its editor tab. Wired by the workbench shell
   * (App.tsx) via `viewActivityEntity` from `activity-view-router.ts`.
   * Optional so the panel can render in isolation (storybook /
   * standalone hosts) without a viewer; a "Not accepted" row has Open
   * only with it.
   */
  onViewEntity?: (entityType: string, entityId: string) => void;
}

const ActivityFeedPanel: React.FC<ActivityFeedPanelProps> = ({ info, onClose, onViewEntity }) => {
  const t = useT();
  const wiring = useMemo(() => createPanelHeaderWiring({ onHide: onClose }), [onClose]);
  // The workspace this page shows, which need not be the host's Active one.
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const notAccepted = useNotAcceptedEntries(workspaceId);
  const discardNotAccepted = useNotAcceptedDiscard(workspaceId);
  const openNotAccepted = useNotAcceptedOpen(workspaceId, onViewEntity);
  const copyNotAccepted = useNotAcceptedCopy(workspaceId);
  const applyNotAccepted = useNotAcceptedApplyAgain(workspaceId, notAccepted);
  // The workspace whose "Not accepted" list the person chose: another
  // workspace opens on what others changed.
  const [notAcceptedChosenIn, setNotAcceptedChosenIn] = useState<string | null>(null);
  const onNotAccepted = workspaceId !== null && notAcceptedChosenIn === workspaceId;
  // A told refusal's Show names its workspace: the window that shows it
  // takes the ask once, whether it was mounted at the press or after.
  useEffect(() => {
    if (workspaceId === null) return;
    const take = (): void => {
      if (takeNotAcceptedReveal(workspaceId)) setNotAcceptedChosenIn(workspaceId);
    };
    take();
    return subscribeNotAcceptedReveal(take);
  }, [workspaceId]);
  const { entries, isLoading, markRead } = useActivityFeed(workspaceId);
  const { isMuted, mute, unmute } = useActivityMutes(workspaceId);
  const { revert } = useActivityRevert(workspaceId);
  const { message } = AntApp.useApp();
  const handleRevert = useCallback(
    async (entry: ActivityEntry) => {
      const result = await revert(entry);
      if (result.ok) {
        message.success(t('workbench.activityFeed.reverted'));
      } else {
        message.error(t('workbench.activityFeed.revertFailed', { reason: humanizeRevertReason(result.reason) }));
      }
    },
    [revert, message, t],
  );
  const handleCardSeen = useCallback(
    (entryIds: readonly string[]) => {
      if (entryIds.length === 0) return;
      markRead(entryIds);
    },
    [markRead],
  );
  const groups = useMemo(() => groupActivityEntriesByMutation(entries), [entries]);

  return (
    <div
      className="rules-right-panel rules-right-panel--activity"
      style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <PanelHeader wiring={wiring} title={<strong>{t('workbench.toolWindows.activity')}</strong>} info={info} />
      {(notAccepted.length > 0 || onNotAccepted) && (
        <ActivitySourceSwitch
          source={onNotAccepted ? 'not-accepted' : 'from-others'}
          notAcceptedCount={notAccepted.length}
          onChange={(source) => setNotAcceptedChosenIn(source === 'not-accepted' ? workspaceId : null)}
        />
      )}
      <div
        style={{
          flex: '1 1 auto',
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {onNotAccepted ? (
          <NotAcceptedList
            entries={notAccepted}
            applyAgainStandings={applyNotAccepted.standings}
            onOpen={openNotAccepted}
            onCopy={copyNotAccepted}
            onApplyAgain={applyNotAccepted.applyAgain}
            onDiscard={discardNotAccepted}
          />
        ) : isLoading && entries.length === 0 ? (
          <div
            style={{
              flex: '1 1 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Spin />
          </div>
        ) : entries.length === 0 ? (
          <ActivityFeedEmpty
            title={t('workbench.activityFeed.emptyTitle')}
            hint={t('workbench.activityFeed.emptyHint')}
          />
        ) : (
          <List<(typeof groups)[number]>
            size="small"
            dataSource={groups}
            style={{ overflow: 'auto', overscrollBehavior: 'none', flex: '1 1 auto' }}
            renderItem={(group) => (
              <List.Item style={{ display: 'block', padding: '6px 10px' }}>
                <ActivityFeedCard
                  group={group}
                  onView={onViewEntity}
                  onMute={mute}
                  onUnmute={unmute}
                  isMuted={isMuted(group.primary.entityType, group.primary.entityId)}
                  onRevert={handleRevert}
                  onSeen={handleCardSeen}
                />
              </List.Item>
            )}
            // Disable antd's split borders; the card draws its own.
            split={false}
          />
        )}
      </div>
    </div>
  );
};

export type { ActivityEntry };
export default ActivityFeedPanel;
