/**
 * DefinitionColumn — the one arrangement of a tab that says where a
 * request's definition comes from: one column in the middle of the tab.
 * A fault stands on top as a card (what went wrong, its details, and the
 * way to try again); under it the spec box, then one line of the two
 * other ways to a definition with the word between them: the import as
 * a link, and the server's own answer where a server can be asked, a
 * spec made here where none can. What a tab reads from the linked spec
 * follows under a rule.
 */

import { CloseCircleOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Typography, theme } from 'antd';
import type React from 'react';
import { Children } from 'react';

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
  /** The second way, after the import on its line; absent where the tab offers none. */
  second?: React.ReactNode;
  /** What the tab reads from the linked spec, under a rule. */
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

/** A rule across the column, led by the word that says what stands under it. */
const ColumnRule: React.FC<{ word: string }> = ({ word }) => {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Text type="secondary" style={{ fontSize: 11 }}>
        {word}
      </Text>
      <div style={{ flex: 1, height: token.lineWidth, background: token.colorBorderSecondary }} />
    </div>
  );
};

const DefinitionColumn: React.FC<DefinitionColumnProps> = ({
  fault,
  box,
  importLabel,
  onImport,
  second,
  children,
  testid,
}) => {
  const t = useT();
  const imports = importLabel !== undefined && onImport !== undefined;
  const hasSecond = second !== undefined && second !== null;
  const fromSpec = Children.toArray(children).length > 0;
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 14, width: '100%', maxWidth: 640, margin: '8px auto 0' }}
      data-testid={testid}
    >
      {fault !== null && <DefinitionFaultCard fault={fault} testid={`${testid}-fault`} />}
      {box}
      {(imports || hasSecond) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }} data-testid={`${testid}-ways`}>
          {imports && (
            <Button
              type="link"
              size="small"
              style={{ padding: 0, height: 'auto' }}
              onClick={onImport}
              data-testid={`${testid}-import`}
            >
              {importLabel}
            </Button>
          )}
          {imports && hasSecond && (
            <Text data-testid={`${testid}-or`}>{t('workbench.editors.request.definition.or')}</Text>
          )}
          {hasSecond && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} data-testid={`${testid}-second`}>
              {second}
            </span>
          )}
        </div>
      )}
      {fromSpec && (
        <div style={{ marginTop: 6 }} data-testid={`${testid}-from-spec`}>
          <ColumnRule word={t('workbench.editors.request.definition.fromSpec')} />
        </div>
      )}
      {children}
    </div>
  );
};

export default DefinitionColumn;
