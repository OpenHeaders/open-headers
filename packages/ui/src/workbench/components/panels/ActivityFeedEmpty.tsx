/**
 * ActivityFeedEmpty — what an Activity list says while it holds nothing:
 * the panel's glyph over a title and one grey sentence.
 */

import { HistoryOutlined } from '@ant-design/icons';
import { Empty, theme } from 'antd';
import type React from 'react';

interface ActivityFeedEmptyProps {
  title: string;
  hint: string;
}

const ActivityFeedEmpty: React.FC<ActivityFeedEmptyProps> = ({ title, hint }) => {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        flex: '1 1 auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        color: token.colorTextSecondary,
      }}
    >
      <Empty
        image={<HistoryOutlined style={{ fontSize: 32, color: token.colorTextQuaternary }} />}
        imageStyle={{ height: 40 }}
        description={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>{title}</span>
            <span style={{ fontSize: 12, color: token.colorTextTertiary }}>{hint}</span>
          </div>
        }
      />
    </div>
  );
};

export default ActivityFeedEmpty;
