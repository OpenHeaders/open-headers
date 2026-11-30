/**
 * MockEditorTab — a mock's tab. It shows what the mock is: the
 * reference a request names it by, the port the desktop app gives it,
 * and its routes in stored order. Nothing here starts a mock.
 */

import { MOCK_ENTITY_TYPE } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { PresenceBadge, useLocalInstanceId } from '@openheaders/ui/shared/awareness';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { Empty, Typography, theme } from 'antd';
import type React from 'react';
import EditorHeader from '../shell/EditorHeader';
import { mockDot } from '../sidebar/icons';
import { mockRouteLabel, mockRouteTag } from './route-face';

interface MockEditorTabProps {
  mockUid: string;
  workspaceId: string | null;
}

const MockEditorTab: React.FC<MockEditorTabProps> = ({ mockUid, workspaceId }) => {
  const { token } = theme.useToken();
  const t = useT();
  const localInstanceId = useLocalInstanceId();
  const mock = useMocks(workspaceId).find((held) => held.uid === mockUid);

  if (!mock) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('workbench.editors.mock.notFound')} />
      </div>
    );
  }

  const label: React.CSSProperties = { fontSize: 12, color: token.colorTextSecondary };
  const code: React.CSSProperties = { fontSize: 12, fontFamily: token.fontFamilyCode };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}>
      <EditorHeader
        title={
          <>
            {mockDot()}
            <Typography.Text strong style={{ fontSize: 13 }}>
              {mock.name}
            </Typography.Text>
            <PresenceBadge entityType={MOCK_ENTITY_TYPE} entityId={mock.uid} excludeInstanceId={localInstanceId} />
          </>
        }
      />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 16 }} data-testid="mock-editor">
        <div
          style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '8px 16px', alignItems: 'baseline' }}
        >
          <span style={label}>{t('workbench.editors.mock.key')}</span>
          <Typography.Text copyable style={code} data-testid="mock-editor-reference">
            {`{{mock.${mock.key}}}`}
          </Typography.Text>
          <span style={label}>{t('workbench.editors.mock.port')}</span>
          <span style={code} data-testid="mock-editor-port">
            {mock.port}
          </span>
          <span style={label}>{t('workbench.editors.mock.routes.title')}</span>
          {mock.routes.length === 0 ? (
            <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
              {t('workbench.editors.mock.routes.empty')}
            </span>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {mock.routes.map((route) => (
                <div key={route.uid} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {mockRouteTag(route)}
                  <span style={code}>{mockRouteLabel(route)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MockEditorTab;
