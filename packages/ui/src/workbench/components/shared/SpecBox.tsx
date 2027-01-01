/**
 * SpecBox — the one box a request picks its spec in, on every tab that
 * links one: the workspace's specs of the request's format, each with
 * what it is, and a search inside the list. Once a spec is picked two
 * presses stand joined to the box: the spec's own tab, and a fresh read
 * of it, which spins while the read is out (`definition-read`) and
 * whose hint says when the spec was last read.
 *
 * A workspace with no spec of the format says so in the open list, with
 * the way to where one is made (`SpecEmptyCta`); a search that matches
 * none says that. A link to a spec that is gone leaves the box reading
 * as empty, with its clear still there to let the link go.
 */

import { ExportOutlined, FileTextOutlined, ReloadOutlined } from '@ant-design/icons';
import type { Spec } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Select, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { postSpecOpen } from '../../data/spec-open';
import { specSavedLabel } from '../specs/spec-said-version';
import { formatReadTime, useDefinitionRead } from './definition-read';
import SpecEmptyCta from './SpecEmptyCta';

const { Text } = Typography;

interface SpecBoxProps {
  /** The workspace's specs of the request's format. */
  specs: readonly Spec[];
  /** The picked spec's uid; null where none is. */
  value: string | null;
  /** A pick, or the box emptied. */
  onChange: (specUid: string | undefined) => void;
  placeholder: string;
  /** The format as a person knows it, for a workspace that holds no spec of it. */
  format: string;
  /** Reads the picked spec again. */
  onRefresh: () => void;
  /** When the picked spec was last read. */
  readAt: number;
  testid: string;
}

const SpecBox: React.FC<SpecBoxProps> = ({
  specs,
  value,
  onChange,
  placeholder,
  format,
  onRefresh,
  readAt,
  testid,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const read = useDefinitionRead();
  const picked = value === null ? undefined : specs.find((spec) => spec.uid === value);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        border: `${token.lineWidth}px solid ${token.colorBorder}`,
        borderRadius: token.borderRadius,
        background: token.colorBgContainer,
      }}
      data-testid={`${testid}-box`}
    >
      <Select
        style={{ flex: 1, minWidth: 0 }}
        variant="borderless"
        showSearch
        allowClear
        optionFilterProp="title"
        placeholder={placeholder}
        // null, not undefined — an undefined value flips the antd Select to uncontrolled. A link to a spec that is
        // gone stays the value, so the box can still be emptied; it reads as the empty box does.
        value={value}
        labelRender={({ label }) => label ?? <span style={{ color: token.colorTextPlaceholder }}>{placeholder}</span>}
        notFoundContent={
          specs.length === 0 ? (
            <SpecEmptyCta format={format} testid={`${testid}-empty`} />
          ) : (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t('workbench.editors.request.definition.noSpecsFound')}
            </Text>
          )
        }
        options={specs.map((spec) => ({
          value: spec.uid,
          title: spec.name,
          label: (
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileTextOutlined style={{ color: token.colorTextSecondary }} />
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{spec.name}</span>
              <Text type="secondary" style={{ fontSize: 11 }}>
                {specSavedLabel(spec)}
              </Text>
            </span>
          ),
        }))}
        onChange={(specUid: string | undefined) => onChange(specUid)}
        data-testid={testid}
      />
      {picked !== undefined && (
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            paddingInline: 4,
            borderLeft: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
          }}
        >
          <Tooltip title={t('workbench.editors.request.definition.openSpec')}>
            <Button
              size="small"
              type="text"
              icon={<ExportOutlined />}
              aria-label={t('workbench.editors.request.definition.openSpec')}
              onClick={() => postSpecOpen(picked.uid, picked.name)}
              data-testid={`${testid}-open`}
            />
          </Tooltip>
          <Tooltip
            title={
              <span data-testid={`${testid}-read-at`}>
                {t('workbench.editors.request.definition.readAt', { time: formatReadTime(readAt) })}
                <br />
                {t('workbench.editors.request.definition.refresh')}
              </span>
            }
          >
            <Button
              size="small"
              type="text"
              icon={<ReloadOutlined />}
              aria-label={t('workbench.editors.request.definition.refresh')}
              loading={read.busy}
              onClick={() => read.run(onRefresh)}
              data-testid={`${testid}-refresh`}
            />
          </Tooltip>
        </span>
      )}
    </div>
  );
};

export default SpecBox;
