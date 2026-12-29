/**
 * DefinitionSourceLayout — the one arrangement of a tab that says where
 * a request's definition comes from (a gRPC request's Service
 * definition, a GraphQL request's Schema): the source pick on top, and
 * what belongs to the picked source stepped in under it behind a thin
 * line — its own lines (a stamp, a failure, a linked spec's name), the
 * ask and the alternative on ONE line with the word between them, the
 * ask's note, the counts and what there is to say of them — then the
 * tab's hint, back at the edge.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Typography, theme } from 'antd';
import type React from 'react';

const { Text } = Typography;

interface DefinitionSourceLayoutProps {
  label: string;
  /** The source pick. */
  select: React.ReactNode;
  /** The picked source's own lines. */
  lines: React.ReactNode;
  /** The ask of the picked source; absent where it has none or it is not offered. */
  ask?: React.ReactNode;
  /** What the ask waits for, said beside its cause. */
  askNote?: React.ReactNode;
  /** The other way to a definition, after the word between the two. */
  alt?: React.ReactNode;
  /** The definition's counts. */
  summary?: React.ReactNode;
  /** What the definition leaves unresolved, under its counts. */
  detail?: React.ReactNode;
  hint: string;
  testid: string;
}

const row: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' };

const DefinitionSourceLayout: React.FC<DefinitionSourceLayoutProps> = ({
  label,
  select,
  lines,
  ask,
  askNote,
  alt,
  summary,
  detail,
  hint,
  testid,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const hasAsk = ask !== undefined && ask !== null;
  const hasAlt = alt !== undefined && alt !== null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 560 }} data-testid={testid}>
      <div>
        <Text type="secondary" style={{ display: 'block', fontSize: 11, marginBottom: 4 }}>
          {label}
        </Text>
        {select}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          marginLeft: 4,
          paddingLeft: 12,
          borderLeft: `2px solid ${token.colorBorderSecondary}`,
        }}
        data-testid={`${testid}-source`}
      >
        {lines}
        {(hasAsk || hasAlt) && (
          <div style={row}>
            {ask}
            {hasAlt && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                {t('workbench.editors.request.definition.or')}
              </Text>
            )}
            {alt}
          </div>
        )}
        {askNote}
        {summary !== undefined && summary !== null && <div style={row}>{summary}</div>}
        {detail}
      </div>
      <Text type="secondary" style={{ fontSize: 11 }}>
        {hint}
      </Text>
    </div>
  );
};

export default DefinitionSourceLayout;
