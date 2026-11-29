/**
 * CollectionVariablesSection — a collection's variables as the body of
 * an editor: the conflict banner, what the scope is, the table, and the
 * merge dialog. The Variables section of a container editor (requests',
 * rules') and the body of the template collection's variables tab.
 *
 * The caller owns the draft and its Save; this is the surface.
 */

import type { Variable } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { VARIABLE_PATHS } from '@openheaders/ui/shared/awareness';
import { EntityConflictBanner, EntityConflictDialog } from '@openheaders/ui/shared/conflicts';
import { Typography } from 'antd';
import type React from 'react';
import VariableTable from '../panels/VariableTable';
import type { CollectionVariableConflictsUi } from './use-collection-variable-conflicts-ui';

const { Text } = Typography;

interface CollectionVariablesSectionProps {
  /** What the scope reaches and what overrides it, in the family's words. */
  description: string;
  variables: Variable[];
  onChange: (next: Variable[]) => void;
  conflictsUi: CollectionVariableConflictsUi;
}

const CollectionVariablesSection: React.FC<CollectionVariablesSectionProps> = ({
  description,
  variables,
  onChange,
  conflictsUi,
}) => {
  const t = useT();
  const named = variables.filter((each) => each.name.trim()).length;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <EntityConflictBanner count={conflictsUi.conflictCount} {...conflictsUi.banner} />
      <div style={{ flex: 1, overflow: 'auto', overscrollBehavior: 'none', padding: 24 }}>
        <div style={{ maxWidth: 920, margin: '0 auto' }}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
            {description}
          </Text>
          <Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 11, fontWeight: 600 }}>
            {t('workbench.variables.variablesCount', { count: named })}
          </Text>
          <VariableTable
            variables={variables}
            onChange={onChange}
            allowSecrets={false}
            rowPath={VARIABLE_PATHS.row}
            conflictBridge={conflictsUi.conflictBridge}
          />
        </div>
      </div>
      <EntityConflictDialog language="json" {...conflictsUi.dialog} />
    </div>
  );
};

export default CollectionVariablesSection;
