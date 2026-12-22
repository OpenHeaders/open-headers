/**
 * A line, open: what its client said of itself beside what the ledger
 * keeps of its token — a term a fact, in the cards an open user's parts
 * sit in. A client that said nothing has one sentence in its card.
 */

import { theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import FactLines from '../FactLines';
import OpenCard from '../OpenCard';
import type { DeviceEntry } from './device-entry';
import { deviceOpenFacts } from './device-open-facts';

const OpenDevice: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const facts = deviceOpenFacts(entry, t, locale);
  const testIdOf = (factId: string): string => `server-admin-device-fact-${factId}-${entry.id}`;
  return (
    <div
      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'start', padding: '4px 4px 8px' }}
      data-testid={`server-admin-device-open-${entry.id}`}
    >
      <OpenCard title={t('workbench.serverAdmin.devices.openClient')}>
        {facts.client.length === 0 ? (
          <div style={{ lineHeight: '22px', color: token.colorTextSecondary }}>
            {t('workbench.serverAdmin.devices.nothingSaid')}
          </div>
        ) : (
          <FactLines facts={facts.client} testIdOf={testIdOf} />
        )}
      </OpenCard>
      <OpenCard
        title={t(
          entry.group === 'session'
            ? 'workbench.serverAdmin.devices.openSession'
            : 'workbench.serverAdmin.devices.openToken',
        )}
      >
        <FactLines facts={facts.token} testIdOf={testIdOf} />
      </OpenCard>
    </div>
  );
};

export default OpenDevice;
