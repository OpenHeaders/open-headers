/**
 * OrgGroupHeader — the heading of one place's workspaces in the
 * Workspace Manager's list.
 */

import type { OrgDescriptor } from '@openheaders/core/identity';
import { OrgIcon } from '@openheaders/ui/shared/workspace-org/OrgIcon';
import { useOrgPlace } from '@openheaders/ui/shared/workspace-org/use-org-place';
import { Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

const { Text } = Typography;

const OrgGroupHeader: React.FC<{ descriptor: OrgDescriptor | null }> = ({ descriptor }) => {
  const { token } = theme.useToken();
  const t = useT();
  const placeOf = useOrgPlace();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 4px 2px' }}>
      {descriptor && <OrgIcon descriptor={descriptor} size={14} style={{ color: token.colorTextTertiary }} />}
      <Text
        style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: 0.3,
          textTransform: 'uppercase',
          color: token.colorTextTertiary,
        }}
      >
        {descriptor ? placeOf(descriptor) : t('workbench.workspace.otherWorkspaces')}
      </Text>
    </div>
  );
};

export default OrgGroupHeader;
