/** The build this server runs: its version, or that the server gave none. */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import FactLines from '../FactLines';
import OpenCard from '../OpenCard';

const BuildCard: React.FC<{ version: string | null }> = ({ version }) => {
  const t = useT();
  return (
    <div data-testid="server-admin-build">
      <OpenCard title={t('workbench.serverAdmin.build.sectionTitle')}>
        <FactLines
          facts={[
            {
              id: 'version',
              term: t('workbench.serverAdmin.build.versionLabel'),
              value: version ?? t('workbench.serverAdmin.build.versionUnknown'),
            },
          ]}
          testIdOf={(factId) => `server-admin-build-${factId}`}
        />
      </OpenCard>
    </div>
  );
};

export default BuildCard;
