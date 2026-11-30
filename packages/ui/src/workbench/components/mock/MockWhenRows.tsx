/**
 * MockWhenRows — the rows an answer's "when" is made of, in the
 * workflow criteria card's four columns: which value of the call is
 * read, the name it is read by, how it compares, and what is expected.
 * Every row must hold; an answer with no rows always holds.
 *
 * A row stores what it reads as one text (`headers.X-Client`); the
 * picker and the name are the editor's reading of it (`when-source`).
 * A row of a kind this build does not know is one quiet line: it can be
 * removed, and is never changed.
 */

import { CloseOutlined } from '@ant-design/icons';
import { isKnownWhenRow, parseCallMember } from '@openheaders/core/mock';
import type { KnownMockWhenRow, MockWhenRow } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Input, Select, Tooltip, theme } from 'antd';
import type React from 'react';
import { TemplateInput } from '../template-input';
import { patternCompiles, whenRowWithKind } from './mock-draft';
import { joinWhenOf, splitWhenOf, WHEN_SOURCES, type WhenSource, whenSourceTakesName } from './when-source';

const SOURCE_LABEL: Record<WhenSource, MessageKey> = {
  method: 'workbench.editors.mock.when.source.method',
  path: 'workbench.editors.mock.when.source.path',
  'path-value': 'workbench.editors.mock.when.source.pathValue',
  query: 'workbench.editors.mock.when.source.query',
  header: 'workbench.editors.mock.when.source.header',
  body: 'workbench.editors.mock.when.source.body',
  'body-value': 'workbench.editors.mock.when.source.bodyValue',
};

// Names as a caller writes them — raw by design.
const NAME_EXAMPLE: Partial<Record<WhenSource, string>> = {
  'path-value': 'id',
  query: 'archived',
  header: 'X-Client',
  'body-value': 'title',
};

const KIND_OPTIONS: { value: KnownMockWhenRow['kind']; labelKey: MessageKey }[] = [
  { value: 'exists', labelKey: 'workbench.editors.live.criteria.kindExists' },
  { value: 'equals', labelKey: 'workbench.editors.live.criteria.kindEquals' },
  { value: 'matches', labelKey: 'workbench.editors.live.criteria.kindMatches' },
];

// A pattern as it is written — raw by design.
const PATTERN_EXAMPLE = '^\\d+$';

interface MockWhenRowsProps {
  value: readonly MockWhenRow[];
  onChange: (next: MockWhenRow[]) => void;
  /** Prefix of the rows' test ids. */
  testId: string;
}

const MockWhenRows: React.FC<MockWhenRowsProps> = ({ value, onChange, testId }) => {
  const { token } = theme.useToken();
  const t = useT();
  if (value.length === 0) return null;

  const replace = (next: KnownMockWhenRow) => onChange(value.map((row) => (row.uid === next.uid ? next : row)));
  const remove = (uid: string) => onChange(value.filter((row) => row.uid !== uid));
  const removeButton = (uid: string, index: number) => (
    <Button
      className="oh-wf-row-remove"
      type="text"
      size="small"
      icon={<CloseOutlined style={{ fontSize: 10 }} />}
      onClick={() => remove(uid)}
      style={{ color: token.colorTextTertiary }}
      aria-label={t('workbench.editors.mock.when.removeAria', { number: index + 1 })}
      data-testid={`${testId}-${index}-remove`}
    />
  );

  return (
    <>
      <div className="oh-wf-card-columns oh-wf-criteria-grid">
        <span>{t('workbench.editors.mock.when.colValue')}</span>
        <span>{t('workbench.editors.mock.when.colName')}</span>
        <span>{t('workbench.editors.mock.when.colComparison')}</span>
        <span>{t('workbench.editors.live.gate.colExpected')}</span>
      </div>
      {value.map((row, index) => {
        if (!isKnownWhenRow(row)) {
          return (
            <div key={row.uid} className="oh-wf-card-row oh-mock-quiet-row" data-testid={`${testId}-${index}`}>
              <span className="oh-wf-quiet">{t('workbench.editors.mock.when.unknown', { kind: row.kind })}</span>
              {removeButton(row.uid, index)}
            </div>
          );
        }
        const read = splitWhenOf(row.of);
        const takesName = read !== null && whenSourceTakesName(read.source);
        // A row that names no value of the call never holds: its name says so.
        const unread = parseCallMember(row.of) === null;
        const badPattern = row.kind === 'matches' && !patternCompiles(row.pattern);
        return (
          <div key={row.uid} className="oh-wf-card-row oh-wf-criteria-grid" data-testid={`${testId}-${index}`}>
            <Select
              size="small"
              style={{ minWidth: 0 }}
              data-testid={`${testId}-${index}-source`}
              value={read?.source}
              options={WHEN_SOURCES.map((source) => ({ value: source, label: t(SOURCE_LABEL[source]) }))}
              onChange={(source: WhenSource) => replace({ ...row, of: joinWhenOf({ source, name: '' }) })}
            />
            {read !== null && !takesName ? (
              <span />
            ) : (
              <Tooltip open={unread ? undefined : false} title={t('workbench.editors.mock.when.unread')}>
                <Input
                  size="small"
                  className="oh-wf-code"
                  style={{ minWidth: 0 }}
                  status={unread ? 'error' : undefined}
                  placeholder={read === null ? undefined : NAME_EXAMPLE[read.source]}
                  data-testid={`${testId}-${index}-name`}
                  value={read === null ? row.of : read.name}
                  onChange={(e) =>
                    replace({
                      ...row,
                      of: read === null ? e.target.value : joinWhenOf({ source: read.source, name: e.target.value }),
                    })
                  }
                />
              </Tooltip>
            )}
            <Select
              size="small"
              style={{ minWidth: 0 }}
              data-testid={`${testId}-${index}-kind`}
              value={row.kind}
              options={KIND_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
              onChange={(kind: KnownMockWhenRow['kind']) => replace(whenRowWithKind(row, kind))}
            />
            <div className="oh-wf-cell-controls">
              {row.kind === 'equals' && (
                <TemplateInput
                  size="small"
                  className="oh-wf-code"
                  style={{ flex: '1 1 72px', minWidth: 0 }}
                  data-testid={`${testId}-${index}-value`}
                  value={row.value}
                  onChange={(next) => replace({ ...row, value: next })}
                />
              )}
              {row.kind === 'matches' && (
                <Tooltip open={badPattern ? undefined : false} title={t('workbench.editors.mock.when.badPattern')}>
                  <Input
                    size="small"
                    className="oh-wf-code"
                    style={{ flex: '1 1 72px', minWidth: 0 }}
                    placeholder={PATTERN_EXAMPLE}
                    status={badPattern ? 'error' : undefined}
                    data-testid={`${testId}-${index}-pattern`}
                    value={row.pattern}
                    onChange={(e) => replace({ ...row, pattern: e.target.value })}
                  />
                </Tooltip>
              )}
            </div>
            {removeButton(row.uid, index)}
          </div>
        );
      })}
    </>
  );
};

export default MockWhenRows;
