/**
 * A line, open: what its client said of itself beside what the ledger
 * keeps of its token — a term a fact, in the cards an open user's parts
 * sit in. A client that said nothing has one sentence in its card.
 */

import { theme } from 'antd';
import { Fragment } from 'react';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import UserCard from '../users/UserCard';
import type { DeviceEntry } from './device-entry';
import { type DeviceFact, deviceOpenFacts } from './device-open-facts';

// The terms take the room of the longest one, in any language; a value keeps the rest and wraps in it.
const FACTS: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(96px, max-content) minmax(0, 1fr)',
  columnGap: 16,
  rowGap: 4,
  lineHeight: '22px',
};

const FactLines: React.FC<{ facts: readonly DeviceFact[]; entryId: string }> = ({ facts, entryId }) => {
  const { token } = theme.useToken();
  return (
    <div style={FACTS}>
      {facts.map((fact) => (
        <Fragment key={fact.id}>
          <span style={{ color: token.colorTextSecondary }}>{fact.term}</span>
          <span
            style={{ color: token.colorText, overflowWrap: 'anywhere', userSelect: 'text' }}
            data-testid={`server-admin-device-fact-${fact.id}-${entryId}`}
          >
            {fact.value}
          </span>
        </Fragment>
      ))}
    </div>
  );
};

const OpenDevice: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const facts = deviceOpenFacts(entry, t, locale);
  return (
    <div
      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'start', padding: '4px 4px 8px' }}
      data-testid={`server-admin-device-open-${entry.id}`}
    >
      <UserCard title={t('workbench.serverAdmin.devices.openClient')}>
        {facts.client.length === 0 ? (
          <div style={{ lineHeight: '22px', color: token.colorTextSecondary }}>
            {t('workbench.serverAdmin.devices.nothingSaid')}
          </div>
        ) : (
          <FactLines facts={facts.client} entryId={entry.id} />
        )}
      </UserCard>
      <UserCard
        title={t(
          entry.group === 'session'
            ? 'workbench.serverAdmin.devices.openSession'
            : 'workbench.serverAdmin.devices.openToken',
        )}
      >
        <FactLines facts={facts.token} entryId={entry.id} />
      </UserCard>
    </div>
  );
};

export default OpenDevice;
