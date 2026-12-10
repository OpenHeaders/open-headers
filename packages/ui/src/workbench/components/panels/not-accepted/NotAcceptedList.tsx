/**
 * NotAcceptedList — what the person changed on this host and the server
 * did not accept, one row an item, under a line that says how long the
 * host keeps them.
 */

import { type NotAcceptedEntry, notAcceptedEntryKey } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Popconfirm, theme } from 'antd';
import type React from 'react';
import ActivityFeedEmpty from '../ActivityFeedEmpty';
import NotAcceptedRow from './NotAcceptedRow';

interface NotAcceptedListProps {
  entries: readonly NotAcceptedEntry[];
  /** Take the named entries out of the workspace's record. */
  onDiscard: (entries: readonly NotAcceptedEntry[]) => void;
}

const NotAcceptedList: React.FC<NotAcceptedListProps> = ({ entries, onDiscard }) => {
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

  return (
    <>
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 20px 2px 22px' }}
        data-testid="not-accepted-head"
      >
        <span style={{ flex: 1, fontSize: 12, color: token.colorTextSecondary }}>
          {t('workbench.activityFeed.notAccepted.kept')}
        </span>
        <Popconfirm
          title={t('workbench.activityFeed.notAccepted.discardAllConfirm')}
          okText={t('workbench.activityFeed.notAccepted.discardAll')}
          okButtonProps={{ danger: true }}
          onConfirm={() => onDiscard(entries)}
        >
          <Button
            size="small"
            type="link"
            style={{ fontSize: 12, padding: 0, height: 'auto' }}
            data-testid="not-accepted-discard-all"
          >
            {t('workbench.activityFeed.notAccepted.discardAll')}
          </Button>
        </Popconfirm>
      </div>
      <div style={{ overflow: 'auto', overscrollBehavior: 'none', flex: '1 1 auto' }} data-testid="not-accepted-list">
        {entries.map((entry) => (
          <div key={notAcceptedEntryKey(entry)} style={{ padding: '6px 10px' }}>
            <NotAcceptedRow entry={entry} onDiscard={(one) => onDiscard([one])} />
          </div>
        ))}
      </div>
    </>
  );
};

export default NotAcceptedList;
