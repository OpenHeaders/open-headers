/**
 * ActivitySourceSwitch — Activity's two lists on one switch: what
 * others changed, and what the person changed here that the server did
 * not accept, with how many items that list holds.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { ConfigProvider, Segmented } from 'antd';
import type React from 'react';

export type ActivitySource = 'from-others' | 'not-accepted';

interface ActivitySourceSwitchProps {
  source: ActivitySource;
  notAcceptedCount: number;
  onChange: (source: ActivitySource) => void;
}

const ActivitySourceSwitch: React.FC<ActivitySourceSwitchProps> = ({ source, notAcceptedCount, onChange }) => {
  const t = useT();
  return (
    <div style={{ padding: '8px 10px 0' }}>
      <ConfigProvider theme={{ token: { fontSize: 12 } }}>
        <Segmented<ActivitySource>
          block
          size="small"
          value={source}
          onChange={onChange}
          options={[
            {
              value: 'from-others',
              label: (
                <span data-testid="activity-source-from-others">{t('workbench.activityFeed.source.fromOthers')}</span>
              ),
            },
            {
              value: 'not-accepted',
              label: (
                <span
                  style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6 }}
                  data-testid="activity-source-not-accepted"
                >
                  {t('workbench.activityFeed.source.notAccepted')}
                  {notAcceptedCount > 0 && <b data-testid="activity-source-not-accepted-count">{notAcceptedCount}</b>}
                </span>
              ),
            },
          ]}
          data-testid="activity-source"
        />
      </ConfigProvider>
    </div>
  );
};

export default ActivitySourceSwitch;
