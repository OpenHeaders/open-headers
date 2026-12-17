/** What a list says when its search and its filters leave it no row, and the press that lets them all go. */

import { Button } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

const NoMatch: React.FC<{ says: string; onClear: () => void }> = ({ says, onClear }) => {
  const t = useT();
  return (
    <>
      <span>{says}</span>
      <Button type="link" size="small" onClick={onClear} data-testid="server-admin-clear-filters">
        {t('workbench.serverAdmin.list.clearFilters')}
      </Button>
    </>
  );
};

export default NoMatch;
