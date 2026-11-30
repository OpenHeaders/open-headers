/**
 * MockAnswerCard — one answer of a route. Shut, it is one line: its
 * name, "When" or "Otherwise", its status. Open, it is edited: its
 * name, the rows of its "when", its status and delay, its headers, its
 * body. The grip at its start drags it to its place — answers are tried
 * in the order they stand.
 *
 * An answer stored after one that always holds is never given, and its
 * line says so. An answer of a kind this build does not know is one
 * quiet line: it is moved and removed, and never changed.
 */

import { CloseOutlined, HolderOutlined } from '@ant-design/icons';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { isFixedAnswer } from '@openheaders/core/mock';
import { MAX_MOCK_DELAY_MS } from '@openheaders/core/schemas';
import { canonicalJson } from '@openheaders/core/sync';
import type { FixedMockAnswer, MockAnswer } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { detectLanguage } from '@openheaders/ui/shared/mime';
import { Button, Input, InputNumber, theme } from 'antd';
import type React from 'react';
import { useRef, useState } from 'react';
import { headersFromRequest, rowsToHeaders } from '../request-editor/draft';
import KeyValueTable, { type KeyValueRow } from '../request-editor/KeyValueTable';
import FormatAwareBodyEditor from '../rule-fields/FormatAwareBodyEditor';
import { type AutoSuggestionContextValue, SuggestionContextProvider } from '../template-input';
import MockWhenRows from './MockWhenRows';
import { headerLeftOut, newWhenRow } from './mock-draft';

interface MockAnswerCardProps {
  answer: MockAnswer;
  open: boolean;
  /** An answer above always holds, so no call gets this one. */
  neverGiven: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<Omit<FixedMockAnswer, 'uid'>>) => void;
  onRemove: () => void;
}

const NO_HEADERS: FixedMockAnswer['headers'] = [];

// What an answer's fields are told: a value of the call is read here.
const ANSWER_FIELDS: AutoSuggestionContextValue = { mockAnswer: true };

function statusTone(status: number): string {
  if (status >= 500) return 'var(--oh-wf-failure)';
  if (status >= 400) return 'var(--ant-color-warning-text)';
  return 'var(--oh-wf-success)';
}

const MockAnswerCard: React.FC<MockAnswerCardProps> = ({ answer, open, neverGiven, onToggle, onChange, onRemove }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: answer.uid,
  });

  // The table keeps a row still being written (no name yet); the answer
  // stores the rows that have one. What arrives from outside the table
  // — a re-seed, another surface's write — replaces the table's rows.
  const stored = isFixedAnswer(answer) ? answer.headers : NO_HEADERS;
  const [rows, setRows] = useState<KeyValueRow[]>(() => headersFromRequest(stored));
  const emittedRef = useRef(stored);
  if (stored !== emittedRef.current && canonicalJson(stored) !== canonicalJson(rowsToHeaders(rows))) {
    emittedRef.current = stored;
    setRows(headersFromRequest(stored));
  }
  const changeHeaders = (next: KeyValueRow[]) => {
    setRows(next);
    const headers = rowsToHeaders(next);
    emittedRef.current = headers;
    onChange({ headers });
  };

  const grip = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      className="oh-wf-steps-grip"
      data-testid={`mock-answer-grip-${answer.uid}`}
      {...attributes}
      {...listeners}
      onClick={(e) => e.stopPropagation()}
      aria-label={t('workbench.editors.live.panel.dragToReorder')}
    >
      <HolderOutlined />
    </button>
  );
  const removeButton = (
    <Button
      type="text"
      size="small"
      icon={<CloseOutlined style={{ fontSize: 10 }} />}
      onClick={(e) => {
        e.stopPropagation();
        onRemove();
      }}
      style={{ color: token.colorTextTertiary }}
      aria-label={t('workbench.editors.mock.answer.remove')}
      data-testid={`mock-answer-remove-${answer.uid}`}
    />
  );
  const shell = (children: React.ReactNode) => (
    <div
      ref={setNodeRef}
      className="oh-mock-answer"
      data-testid={`mock-answer-${answer.uid}`}
      data-dragging={isDragging ? 'true' : undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <SuggestionContextProvider value={ANSWER_FIELDS}>{children}</SuggestionContextProvider>
    </div>
  );

  if (!isFixedAnswer(answer)) {
    return shell(
      <div className="oh-mock-answer-head">
        {grip}
        <span className="oh-wf-quiet oh-mock-answer-name">
          {t('workbench.editors.mock.answer.unknown', { kind: answer.kind })}
        </span>
        {removeButton}
      </div>,
    );
  }

  const fixed = answer;
  const contentType = fixed.headers.find((header) => header.key.trim().toLowerCase() === 'content-type')?.value ?? '';

  return shell(
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the line is the answer's press, made wide */}
      <div className="oh-mock-answer-head" data-open={open ? 'true' : undefined} onClick={onToggle} onKeyDown={() => {}}>
        {grip}
        <button type="button" className="oh-wf-caret" aria-expanded={open}>
          <span className="oh-wf-caret-glyph" aria-hidden="true">
            &#9654;
          </span>
          <span className={fixed.name === '' ? 'oh-wf-quiet' : undefined}>
            {fixed.name === '' ? t('workbench.editors.mock.answer.unnamed') : fixed.name}
          </span>
        </button>
        <span className="oh-wf-quiet oh-mock-answer-name">
          {fixed.when.length === 0
            ? t('workbench.editors.mock.answer.otherwise')
            : t('workbench.editors.mock.answer.whenCount', { count: fixed.when.length })}
        </span>
        {neverGiven && (
          <span className="oh-mock-note" data-testid={`mock-answer-never-${answer.uid}`}>
            {t('workbench.editors.mock.answer.neverGiven')}
          </span>
        )}
        <span className="oh-mock-status" style={{ color: statusTone(fixed.status) }}>
          {fixed.status}
        </span>
        {removeButton}
      </div>
      {open && (
        <div className="oh-mock-answer-body">
          <div className="oh-wf-field">
            <span className="oh-wf-label">{t('workbench.editors.mock.answer.name')}</span>
            <Input
              size="small"
              data-testid="mock-answer-name"
              value={fixed.name}
              onChange={(e) => onChange({ name: e.target.value })}
            />
          </div>
          <div>
            <div className="oh-mock-section-head">
              <span className="oh-wf-label">{t('workbench.editors.mock.answer.when')}</span>
              <span className="oh-wf-quiet oh-mock-section-hint">{t('workbench.editors.mock.answer.whenHint')}</span>
              <Button
                type="link"
                size="small"
                data-testid="mock-when-add"
                onClick={() => onChange({ when: [...fixed.when, newWhenRow()] })}
              >
                {t('workbench.editors.mock.when.add')}
              </Button>
            </div>
            <MockWhenRows value={fixed.when} onChange={(when) => onChange({ when })} testId="mock-when" />
          </div>
          <div className="oh-mock-field-line">
            <div className="oh-wf-field">
              <span className="oh-wf-label">{t('workbench.editors.mock.answer.status')}</span>
              <InputNumber
                size="small"
                className="oh-wf-code"
                style={{ width: 88 }}
                min={200}
                max={599}
                precision={0}
                data-testid="mock-answer-status"
                value={fixed.status}
                onChange={(status) => {
                  if (status !== null) onChange({ status });
                }}
              />
            </div>
            <div className="oh-wf-field">
              <span className="oh-wf-label">{t('workbench.editors.mock.answer.delay')}</span>
              <InputNumber
                size="small"
                className="oh-wf-code"
                style={{ width: 112 }}
                min={0}
                max={MAX_MOCK_DELAY_MS}
                precision={0}
                suffix="ms"
                data-testid="mock-answer-delay"
                value={fixed.delayMs ?? 0}
                onChange={(delayMs) => onChange({ delayMs: delayMs === null || delayMs === 0 ? undefined : delayMs })}
              />
            </div>
          </div>
          <div>
            <div className="oh-mock-section-head">
              <span className="oh-wf-label">{t('workbench.editors.mock.answer.headers')}</span>
            </div>
            <KeyValueTable
              rows={rows}
              onChange={changeHeaders}
              keyPlaceholder={t('workbench.editors.request.headers.keyPlaceholder')}
              rowWarning={(row) => {
                const why = row.enabled ? headerLeftOut(row.key) : null;
                if (why === null) return null;
                return {
                  message:
                    why === 'length'
                      ? t('workbench.editors.mock.answer.headerLength')
                      : t('workbench.editors.mock.answer.headerName'),
                };
              }}
            />
          </div>
          <div>
            <div className="oh-mock-section-head">
              <span className="oh-wf-label">{t('workbench.editors.mock.answer.body')}</span>
            </div>
            <FormatAwareBodyEditor
              value={fixed.body}
              onChange={(body) => onChange({ body })}
              language={detectLanguage(contentType) ?? 'json'}
            />
          </div>
        </div>
      )}
    </>,
  );
};

export default MockAnswerCard;
