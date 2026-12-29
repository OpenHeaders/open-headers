/**
 * MockLogTab — a mock's calls (the mocks plan, the Log tab): a row a
 * call, the newest first — when it came, its method and path, what
 * answered it, its status. A call nothing of the mock answered — no
 * route took it, it was refused, no answer's "when" held — reads in the
 * warning tone. A press of a row opens that call: beside the list where
 * the Log's pane has room for the two, where a second press shuts it;
 * in a narrower pane the call takes the pane, with a way back to the
 * list (ruling 31 as amended). The call opens in the view its place
 * gives the person: whole, or masked. Among the calls a quiet row says
 * when the mock started, was updated, stopped: its time and one
 * sentence, and a press opens nothing.
 *
 * Over the calls a bar narrows them (ruling 40): a part of the path,
 * the method, the status, when the call came, a header it carried —
 * the last where the place names each call's headers. While it narrows
 * the Log the rows that are no call are left out, and a filter that
 * leaves no call says so where the rows would stand, with the way to
 * let it go. An opened call stays opened whether the filter lists its
 * row or not.
 *
 * The rows are the place's log as the page read it: kept after the mock
 * stops — its "Stopped" row says so, or a line over the rows where the
 * place writes no such row — and emptied when it starts again. The foot
 * says how many calls a log keeps.
 */

import { ExportOutlined } from '@ant-design/icons';
import type { MockCallViewWire } from '@openheaders/core/bridge';
import { MOCK_LOG_ROWS } from '@openheaders/core/mock';
import type { Mock } from '@openheaders/core/types';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { Button, Empty } from 'antd';
import type React from 'react';
import { useEffect, useState } from 'react';
import type { MockCallsReading } from '../../data/mock-calls-store';
import { methodTag } from '../sidebar/icons';
import MockCallPane from './MockCallPane';
import MockLogFilterBar from './MockLogFilterBar';
import {
  isLogFiltered,
  isLogFilteredByTime,
  type MockLogFilter,
  NO_LOG_FILTER,
  narrowMockLog,
} from './mock-log-filter';
import { describeCallAnswer, describeLogEvent, formatCallTime, mockLogRows } from './mock-log-words';
import { mockReadRefusalSentence } from './mock-run-words';
import type { MockCallToSend } from './route-request';
import { statusTone } from './status-tone';
import { type OpenedMockCall, useMockCallDetail } from './use-mock-calls';

interface MockLogTabProps {
  workspaceId: string | null;
  /** The mock as saved: a row's route and answer are named from it. */
  mock: Mock;
  /** The place the calls are read from; `null` = this engine's own door. */
  backendId: string | null;
  /** The place is the workspace's server: a mock there answers at a path of the server's address, on no port of its own. */
  atServer: boolean;
  /** The view a pressed row opens its call in. */
  callView: MockCallViewWire;
  running: boolean;
  reading: MockCallsReading;
  opened: OpenedMockCall | null;
  onOpen: (opened: OpenedMockCall | null) => void;
  /** What narrows the calls listed — the mock's tab keeps it. */
  filter: MockLogFilter;
  onFilterChange: (filter: MockLogFilter) => void;
  onOpenRoute: (routeUid: string) => void;
  /** Start a request at the mock's address — the link on the row that says the mock started. Absent = no link. */
  onOpenRequest?: () => void;
  /** Send an opened call again from a new request — the mark on its line. Absent = no mark. */
  onOpenCall?: (call: MockCallToSend) => void;
}

const CLOCK_MS = 5_000;

/** While a span of time narrows the Log, what it lists changes as the clock runs: it is read again every few seconds. */
function useClock(running: boolean): void {
  const [, setReads] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setReads((reads) => reads + 1), CLOCK_MS);
    return () => clearInterval(timer);
  }, [running]);
}

const MockLogTab: React.FC<MockLogTabProps> = ({
  workspaceId,
  mock,
  backendId,
  atServer,
  callView,
  running,
  reading,
  opened,
  onOpen,
  filter,
  onFilterChange,
  onOpenRoute,
  onOpenRequest,
  onOpenCall,
}) => {
  const { locale, t } = useLocale();
  const { startedAt, calls, events, refused } = reading;
  const filtered = isLogFiltered(filter);
  useClock(isLogFilteredByTime(filter));
  const narrowed = narrowMockLog(calls, filter, Date.now(), t);
  // A place that writes the log's "Stopped" row has said it; the line below is for one that writes none.
  const stoppedSaid = events[events.length - 1]?.kind === 'stopped';
  // A call stays opened only in the log it was opened in, and while the page holds its row.
  const openedRow =
    opened !== null && opened.startedAt === startedAt ? (calls.find((row) => row.seq === opened.seq) ?? null) : null;
  const read = useMockCallDetail(
    workspaceId,
    mock.uid,
    backendId,
    openedRow === null || startedAt === null ? null : { startedAt, seq: openedRow.seq },
    callView,
  );
  const refusedLine =
    refused === null ? null : (
      <div className="oh-mock-run-line" data-testid="mock-log-refused">
        {mockReadRefusalSentence(refused, t, atServer)}
      </div>
    );

  if ((calls.length === 0 && events.length === 0) || startedAt === null) {
    return (
      <>
        {refusedLine}
        <div className="oh-mock-routes-empty" data-testid="mock-log-empty">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t(running ? 'workbench.editors.mock.log.empty' : 'workbench.editors.mock.log.notStarted')}
          />
        </div>
      </>
    );
  }

  return (
    <>
      {refusedLine}
      {!running && !stoppedSaid && (
        <div className="oh-mock-run-line" data-testid="mock-log-stopped">
          {t('workbench.editors.mock.log.stopped')}
        </div>
      )}
      <div className="oh-mock-log" data-testid="mock-log" data-opened={openedRow !== null ? 'true' : undefined}>
        {(calls.length > 0 || filtered) && (
          <MockLogFilterBar filter={filter} onChange={onFilterChange} narrowed={narrowed} total={calls.length} />
        )}
        <div className="oh-mock-log-list">
          <div className="oh-wf-card-columns oh-mock-log-grid oh-mock-log-head">
            <span>{t('workbench.editors.mock.log.colTime')}</span>
            <span />
            <span>{t('workbench.editors.mock.when.source.path')}</span>
            <span className="oh-mock-log-answer">{t('workbench.editors.mock.log.colAnswer')}</span>
            <span className="oh-mock-log-status">{t('workbench.editors.mock.answer.status')}</span>
          </div>
          {filtered && narrowed.shown.length === 0 && (
            <div className="oh-mock-run-line" data-testid="mock-log-no-match">
              {t('workbench.editors.mock.log.filter.noMatch')}
              <Button
                type="link"
                size="small"
                data-testid="mock-log-filter-clear"
                onClick={() => onFilterChange(NO_LOG_FILTER)}
              >
                {t('workbench.serverAdmin.list.clearFilters')}
              </Button>
            </div>
          )}
          {mockLogRows(narrowed.shown, filtered ? [] : events).map((entry) => {
            if (entry.kind === 'event') {
              return (
                <div
                  key={`event ${entry.key}`}
                  className="oh-wf-card-row oh-mock-log-grid oh-mock-log-row oh-mock-log-event"
                  data-testid={`mock-log-event-${entry.event.kind}`}
                >
                  <span className="oh-wf-history-cell">{formatCallTime(entry.event.at, locale)}</span>
                  <span className="oh-wf-history-cell oh-mock-log-event-words">
                    {describeLogEvent(entry.event, t, atServer)}
                    {entry.event.kind === 'started' && onOpenRequest !== undefined && (
                      <Button
                        type="link"
                        size="small"
                        icon={<ExportOutlined />}
                        iconPlacement="end"
                        data-testid="mock-log-send-request"
                        onClick={onOpenRequest}
                        style={{ height: 'auto', padding: '0 0 0 8px', fontSize: 'inherit' }}
                      >
                        {t('workbench.editors.mock.log.event.sendRequest')}
                      </Button>
                    )}
                  </span>
                </div>
              );
            }
            const row = entry.call;
            const shown = row.seq === openedRow?.seq;
            const words = describeCallAnswer(row, mock, t);
            return (
              <button
                key={row.seq}
                type="button"
                className="oh-wf-card-row oh-wf-history-row oh-mock-log-grid oh-mock-log-row"
                data-testid={`mock-log-row-${row.seq}`}
                data-missed={words.missed ? 'true' : undefined}
                data-shown={shown ? 'true' : undefined}
                aria-current={shown ? 'true' : undefined}
                onClick={() => onOpen(shown ? null : { startedAt, seq: row.seq })}
              >
                <span className="oh-wf-history-cell">{formatCallTime(row.at, locale)}</span>
                {methodTag(row.method)}
                <span className="oh-mock-route-path">{row.path}</span>
                <span className="oh-wf-history-cell oh-mock-log-answer">{words.text}</span>
                <span className="oh-mock-status oh-mock-log-status" style={{ color: statusTone(row.status) }}>
                  {row.status}
                </span>
              </button>
            );
          })}
        </div>
        {openedRow !== null && (
          <div className="oh-mock-call-pane">
            {/* Keyed by the call: how a body is viewed is the call's own. */}
            <MockCallPane
              key={`${startedAt} ${openedRow.seq}`}
              row={openedRow}
              words={describeCallAnswer(openedRow, mock, t)}
              read={read}
              atServer={atServer}
              onOpenRoute={onOpenRoute}
              onOpenRequest={onOpenCall}
              onClose={() => onOpen(null)}
            />
          </div>
        )}
        <div className="oh-wf-card-foot oh-mock-log-foot" data-testid="mock-log-foot">
          {t('workbench.editors.mock.log.foot', { limit: MOCK_LOG_ROWS })}
        </div>
      </div>
    </>
  );
};

export default MockLogTab;
