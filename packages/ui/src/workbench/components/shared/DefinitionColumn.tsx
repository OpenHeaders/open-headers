/**
 * DefinitionColumn — the one arrangement of a tab that says where a
 * request's definition comes from: one column in the middle of the tab.
 * A fault stands on top as a card (what went wrong, its details, and the
 * way to try again); under it the spec box, then one line of the two
 * other ways to a definition with the word between them: the import as
 * a link, and the server's own answer where a server can be asked, a
 * spec made here where none can. What a tab reads from the linked spec
 * follows under a rule.
 *
 * A read made again shows (`definition-read`): "Try again" and the
 * box's "Refresh" spin while it is out, and once a try has settled a
 * grey line beside "Try again" says when it was made — and that the
 * card says what it said before, where it does.
 */

import { CloseCircleOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Typography, theme } from 'antd';
import type React from 'react';
import { Children, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type DefinitionRead, DefinitionReadContext, formatReadTime, READ_HOLD_MS } from './definition-read';

const { Text } = Typography;

/** What stands in the way of a definition, as the card says it. */
export interface DefinitionFault {
  sentence: string;
  /** The fault in the source's own words, a line each. */
  details: readonly string[];
  /** Tries again; absent where there is nothing to try. */
  onRetry?: () => void;
  /** A try is out and waits on a server; absent where a try is done within its press. */
  retrying?: boolean;
}

/** A try: when it was made, what the card said before it and, once it settled, after it. */
type DefinitionTry =
  | { at: number; before: string | null; settled: false }
  | { at: number; before: string | null; settled: true; after: string | null };

/** What a card says, as one text; null for no card. */
const saidBy = (fault: DefinitionFault | null): string | null =>
  fault === null ? null : [fault.sentence, ...fault.details].join('\n');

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

interface DefinitionFaultCardProps {
  fault: DefinitionFault;
  /** A read is out. */
  busy: boolean;
  /** Runs the try under the column's spin. */
  onRetry: (() => void) | undefined;
  /** The settled try's line; null before any and while one is out. */
  tried: string | null;
  testid: string;
}

const DefinitionFaultCard: React.FC<DefinitionFaultCardProps> = ({ fault, busy, onRetry, tried, testid }) => {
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }}>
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
        {onRetry && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Button size="small" loading={busy} onClick={onRetry} data-testid={`${testid}-retry`}>
              {t('workbench.editors.request.definition.retry')}
            </Button>
            {tried !== null && (
              <Text
                type="secondary"
                role="status"
                style={{ fontSize: 11, marginLeft: 'auto' }}
                data-testid={`${testid}-tried`}
              >
                {tried}
              </Text>
            )}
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
  const said = saidBy(fault);
  const [holding, setHolding] = useState(false);
  const [lastTry, setLastTry] = useState<DefinitionTry | null>(null);
  const hold = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(hold.current), []);
  const busy = holding || fault?.retrying === true;

  const run = useCallback(
    (read: () => void) => {
      setHolding(true);
      setLastTry({ at: Date.now(), before: said, settled: false });
      read();
      window.clearTimeout(hold.current);
      hold.current = window.setTimeout(() => setHolding(false), READ_HOLD_MS);
    },
    [said],
  );
  // A try has settled once nothing is out: what the card says then is kept beside what it said before.
  useEffect(() => {
    if (busy || lastTry === null || lastTry.settled) return;
    setLastTry({ at: lastTry.at, before: lastTry.before, settled: true, after: said });
  }, [busy, lastTry, said]);
  const read = useMemo<DefinitionRead>(() => ({ busy, run }), [busy, run]);

  // The line stands in the card the try left, for as long as that card says the same.
  const stands = lastTry?.settled === true && !busy && lastTry.before !== null && lastTry.after === said;
  const tried = !stands
    ? null
    : lastTry.before === lastTry.after
      ? t('workbench.editors.request.definition.triedNoChange', { time: formatReadTime(lastTry.at) })
      : t('workbench.editors.request.definition.tried', { time: formatReadTime(lastTry.at) });
  const retry = fault?.onRetry;

  const imports = importLabel !== undefined && onImport !== undefined;
  const hasSecond = second !== undefined && second !== null;
  const fromSpec = Children.toArray(children).length > 0;
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 14, width: '100%', maxWidth: 640, margin: '8px auto 0' }}
      data-testid={testid}
    >
      {fault !== null && (
        <DefinitionFaultCard
          fault={fault}
          busy={busy}
          onRetry={retry === undefined ? undefined : () => run(retry)}
          tried={tried}
          testid={`${testid}-fault`}
        />
      )}
      <DefinitionReadContext.Provider value={read}>{box}</DefinitionReadContext.Provider>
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
