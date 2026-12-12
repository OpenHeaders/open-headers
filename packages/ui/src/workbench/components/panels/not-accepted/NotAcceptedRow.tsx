/**
 * NotAcceptedRow — one entry of the "Not accepted" list: the item as
 * its name (its kind and a short id where it had none), when its change
 * was refused, what the change did, and the entry's links: Open, Copy,
 * Apply again, Discard.
 */

import { type NotAcceptedEntry, notAcceptedEntryKey } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Space, Tag, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { formatRelativeMs } from '../../live/live-display';
import { entityLabel } from '../activity-entity-label';
import { KIND_META } from '../activity-kind-meta';
import { notAcceptedChipKind } from './not-accepted-chip';

const { Text } = Typography;

interface NotAcceptedRowProps {
  entry: NotAcceptedEntry;
  /** Handed in where the entry's item opens with the person's version as its draft; the link is absent without it. */
  onOpen?: (entry: NotAcceptedEntry) => void;
  /** Handed in where the entry's item has a version to copy; the link is absent without it. */
  onCopy?: (entry: NotAcceptedEntry) => void;
  /** Handed in where the person may apply the entry again; the link is absent without it. */
  onApplyAgain?: (entry: NotAcceptedEntry) => void;
  onDiscard: (entry: NotAcceptedEntry) => void;
}

const LINK_STYLE: React.CSSProperties = { padding: 0, height: 'auto', fontSize: 12 };

const NotAcceptedRow: React.FC<NotAcceptedRowProps> = ({ entry, onOpen, onCopy, onApplyAgain, onDiscard }) => {
  const t = useT();
  const { token } = theme.useToken();
  const label = entry.name ?? entityLabel(entry.itemType, entry.itemId);
  const chip = KIND_META[notAcceptedChipKind(entry.writes)];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        padding: '8px 10px',
        background: token.colorBgContainer,
        borderLeft: '2px solid transparent',
        borderRadius: token.borderRadiusSM,
      }}
      data-testid="not-accepted-row"
      data-item={notAcceptedEntryKey(entry)}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text strong ellipsis={{ tooltip: label }} style={{ fontSize: 13, minWidth: 0 }}>
          {label}
        </Text>
        <Tooltip title={new Date(entry.refusedAt).toISOString()}>
          <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
            {formatRelativeMs(entry.refusedAt)}
          </Text>
        </Tooltip>
      </div>
      <div>
        <Tag color={chip.color} style={{ marginInlineEnd: 0 }} data-testid="not-accepted-chip">
          {t(chip.labelKey)}
        </Tag>
      </div>
      <Space size={8} style={{ marginTop: 2 }}>
        {onOpen && (
          <Button
            size="small"
            type="link"
            style={LINK_STYLE}
            onClick={() => onOpen(entry)}
            data-testid="not-accepted-open"
          >
            {t('workbench.activityFeed.notAccepted.open')}
          </Button>
        )}
        {onCopy && (
          <Button
            size="small"
            type="link"
            style={LINK_STYLE}
            onClick={() => onCopy(entry)}
            data-testid="not-accepted-copy"
          >
            {t('shared.action.copy')}
          </Button>
        )}
        {onApplyAgain && (
          <Button
            size="small"
            type="link"
            style={LINK_STYLE}
            onClick={() => onApplyAgain(entry)}
            data-testid="not-accepted-apply-again"
          >
            {t('workbench.activityFeed.notAccepted.applyAgain')}
          </Button>
        )}
        <Button
          size="small"
          type="link"
          style={LINK_STYLE}
          onClick={() => onDiscard(entry)}
          data-testid="not-accepted-discard"
        >
          {t('workbench.activityFeed.notAccepted.discard')}
        </Button>
      </Space>
    </div>
  );
};

export default NotAcceptedRow;
