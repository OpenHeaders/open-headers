/**
 * ContainerTitle — who a container editor's header says it is: the
 * collection's or the folder's glyph, its name, and who else has it
 * open. The request, the rule and the template container's alike.
 */

import { FolderOpenOutlined, FolderOutlined } from '@ant-design/icons';
import { PresenceBadge, useLocalInstanceId } from '@openheaders/ui/shared/awareness';
import { Typography, theme } from 'antd';
import type React from 'react';

interface ContainerTitleProps {
  kind: 'collection' | 'folder';
  name: string;
  entityType: string;
  entityId: string;
}

export const ContainerTitle: React.FC<ContainerTitleProps> = ({ kind, name, entityType, entityId }) => {
  const { token } = theme.useToken();
  const localInstanceId = useLocalInstanceId();
  const Glyph = kind === 'collection' ? FolderOpenOutlined : FolderOutlined;
  return (
    <>
      <Glyph style={{ fontSize: 13, color: token.colorTextTertiary }} />
      <Typography.Text strong style={{ fontSize: 13 }}>
        {name}
      </Typography.Text>
      <PresenceBadge
        entityType={entityType}
        entityId={entityId}
        excludeInstanceId={localInstanceId}
        style={{ marginLeft: 6 }}
      />
    </>
  );
};
