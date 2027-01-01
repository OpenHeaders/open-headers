/**
 * DefinitionColumn — the one arrangement of a tab that says where a
 * request's definition comes from: one column in the middle of the tab.
 * A fault stands on top as a card (what went wrong, its details, and the
 * way to try again); under it the spec box, the import as a link, then a
 * rule with the word between the two ways and the server's own answer
 * as one line. What a tab says beyond that follows under it. A Spec tab
 * is the same column with the card, the box and its own lines alone.
 */

import { CloseCircleOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Typography, theme } from 'antd';
import type React from 'react';

const { Text } = Typography;

/** What stands in the way of a definition, as the card says it. */
export interface DefinitionFault {
  sentence: string;
  /** The fault in the source's own words, a line each. */
  details: readonly string[];
  /** Tries again; absent where there is nothing to try. */
  onRetry?: () => void;
}

interface DefinitionColumnProps {
  fault: DefinitionFault | null;
  box: React.ReactNode;
  /** The import link's words; absent on a tab that has no import. */
  importLabel?: string;
  /** Opens the import; absent where the person may not make a spec. */
  onImport?: () => void;
  /** The server's own answer, under the rule; absent on a tab that has none. */
  server?: React.ReactNode;
  children?: React.ReactNode;
  testid: string;
}

const detailStyle: React.CSSProperties = { fontSize: 12, fontFamily: "'SF Mono', monospace", overflowWrap: 'anywhere' };

const DefinitionFaultCard: React.FC<{ fault: DefinitionFault; testid: string }> = ({ fault, testid }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: 'flex',
        gap: 10,
        padding: '12px 14px',
        borderRadius: token.borderRadius,
        background: token.colorErrorBg,
        border: `${token.lineWidth}px solid ${token.colorErrorBorder}`,
      }}
      data-testid={testid}
    >
      <CloseCircleOutlined style={{ color: token.colorError, marginTop: 4 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        <Text data-testid={`${testid}-sentence`}>{fault.sentence}</Text>
        {fault.details.length > 0 && (
          <div style={{ display: 'flex', gap: 6, fontSize: 12 }}>
            <Text strong style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
              {t('workbench.editors.request.definition.faultDetails')}
            </Text>
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }} data-testid={`${testid}-details`}>
              {fault.details.map((detail) => (
                <Text key={detail} style={detailStyle}>
                  {detail}
                </Text>
              ))}
            </div>
          </div>
        )}
        {fault.onRetry && (
          <div>
            <Button size="small" onClick={fault.onRetry} data-testid={`${testid}-retry`}>
              {t('workbench.editors.request.definition.retry')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

const DefinitionColumn: React.FC<DefinitionColumnProps> = ({
  fault,
  box,
  importLabel,
  onImport,
  server,
  children,
  testid,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 14, width: '100%', maxWidth: 640, margin: '8px auto 0' }}
      data-testid={testid}
    >
      {fault !== null && <DefinitionFaultCard fault={fault} testid={`${testid}-fault`} />}
      {box}
      {importLabel !== undefined && onImport !== undefined && (
        <div>
          <Button
            type="link"
            size="small"
            style={{ padding: 0, height: 'auto' }}
            onClick={onImport}
            data-testid={`${testid}-import`}
          >
            {importLabel}
          </Button>
        </div>
      )}
      {server !== undefined && server !== null && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              {t('workbench.editors.request.definition.or')}
            </Text>
            <div style={{ flex: 1, height: token.lineWidth, background: token.colorBorderSecondary }} />
          </div>
          <div
            style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
            data-testid={`${testid}-server`}
          >
            {server}
          </div>
        </>
      )}
      {children}
    </div>
  );
};

export default DefinitionColumn;
