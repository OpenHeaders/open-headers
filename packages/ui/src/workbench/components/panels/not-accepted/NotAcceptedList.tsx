/**
 * NotAcceptedList — what the person changed on this host and the server
 * did not accept, one row an item, under a head line that says what the
 * person may do in the workspace now and how long the host keeps them.
 *
 * Apply again is on a row, and Apply all on the head, only where the
 * person holds what the row's change asks. Apply all asks nothing, so it
 * leaves out a row whose press asks first. Copy is on a row whose item
 * has a version to read, and Open on one whose editor shows that version
 * as a draft.
 */

import { type NotAcceptedEntry, notAcceptedEntryKey } from '@openheaders/core/sync';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Popconfirm, theme } from 'antd';
import type React from 'react';
import ActivityFeedEmpty from '../ActivityFeedEmpty';
import {
  type ApplyAgainStanding,
  applyAllTakes,
  type WorkspaceStandingSaid,
  workspaceStandingSaid,
} from './apply-again-standing';
import { notAcceptedCopyOffered } from './copy-offered';
import NotAcceptedRow from './NotAcceptedRow';
import { notAcceptedOpenOffered } from './open-offered';

interface NotAcceptedListProps {
  entries: readonly NotAcceptedEntry[];
  /** Each entry's standing by its key; an entry with none is offered no Apply again. */
  applyAgainStandings: ReadonlyMap<string, ApplyAgainStanding>;
  /** Open the entry's item with the person's version as its unsaved draft; no row has Open without it. */
  onOpen?: (entry: NotAcceptedEntry) => void;
  /** Put the entry's item, as the person left it, on the clipboard. */
  onCopy: (entry: NotAcceptedEntry) => void;
  /** Hand the named entries to the host to apply again. */
  onApplyAgain: (entries: readonly NotAcceptedEntry[]) => void;
  /** Take the named entries out of the workspace's record. */
  onDiscard: (entries: readonly NotAcceptedEntry[]) => void;
}

const STANDING_KEY: Record<NonNullable<WorkspaceStandingSaid>, MessageKey> = {
  'read-only': 'workbench.activityFeed.notAccepted.readOnly',
  'can-edit-again': 'workbench.activityFeed.notAccepted.canEditAgain',
};

const HEAD_LINK_STYLE: React.CSSProperties = { fontSize: 12, padding: 0, height: 'auto' };

const NotAcceptedList: React.FC<NotAcceptedListProps> = ({
  entries,
  applyAgainStandings,
  onOpen,
  onCopy,
  onApplyAgain,
  onDiscard,
}) => {
  const t = useT();
  const { token } = theme.useToken();

  if (entries.length === 0) {
    return (
      <ActivityFeedEmpty
        title={t('workbench.activityFeed.notAccepted.emptyTitle')}
        hint={t('workbench.activityFeed.notAccepted.emptyHint')}
      />
    );
  }

  const mayApplyAgain = (entry: NotAcceptedEntry): boolean =>
    applyAgainStandings.get(notAcceptedEntryKey(entry)) === 'held';
  const takenByApplyAll = entries.filter((entry) => mayApplyAgain(entry) && applyAllTakes(entry));
  const said = workspaceStandingSaid(applyAgainStandings.values());

  return (
    <>
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 20px 2px 22px' }}
        data-testid="not-accepted-head"
      >
        <span style={{ flex: 1, fontSize: 12, color: token.colorTextSecondary }}>
          {said !== null && (
            <span style={{ marginInlineEnd: 4 }} data-testid="not-accepted-standing">
              {t(STANDING_KEY[said])}
            </span>
          )}
          {t('workbench.activityFeed.notAccepted.kept')}
        </span>
        {takenByApplyAll.length > 0 && (
          <Button
            size="small"
            type="link"
            style={HEAD_LINK_STYLE}
            onClick={() => onApplyAgain(takenByApplyAll)}
            data-testid="not-accepted-apply-all"
          >
            {t('workbench.activityFeed.notAccepted.applyAll')}
          </Button>
        )}
        <Popconfirm
          title={t('workbench.activityFeed.notAccepted.discardAllConfirm')}
          okText={t('workbench.activityFeed.notAccepted.discardAll')}
          okButtonProps={{ danger: true }}
          onConfirm={() => onDiscard(entries)}
        >
          <Button size="small" type="link" style={HEAD_LINK_STYLE} data-testid="not-accepted-discard-all">
            {t('workbench.activityFeed.notAccepted.discardAll')}
          </Button>
        </Popconfirm>
      </div>
      <div style={{ overflow: 'auto', overscrollBehavior: 'none', flex: '1 1 auto' }} data-testid="not-accepted-list">
        {entries.map((entry) => (
          <div key={notAcceptedEntryKey(entry)} style={{ padding: '6px 10px' }}>
            <NotAcceptedRow
              entry={entry}
              onOpen={notAcceptedOpenOffered(entry) ? onOpen : undefined}
              onCopy={notAcceptedCopyOffered(entry) ? onCopy : undefined}
              onApplyAgain={mayApplyAgain(entry) ? (one) => onApplyAgain([one]) : undefined}
              onDiscard={(one) => onDiscard([one])}
            />
          </div>
        ))}
      </div>
    </>
  );
};

export default NotAcceptedList;
