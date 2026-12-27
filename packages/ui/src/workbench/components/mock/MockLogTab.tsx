/**
 * MockLogTab — a mock's calls (the mocks plan, the Log tab): a row a
 * call, the newest first — when it came, its method and path, what
 * answered it, its status. A call nothing of the mock answered — no
 * route took it, it was refused, no answer's "when" held — reads in the
 * warning tone. A press of a row opens that call: beside the list where
 * the Log's pane has room for the two, where a second press shuts it;
 * in a narrower pane the call takes the pane, with a way back to the
 * list (ruling 31 as amended). The call opens in the view its place
 * gives the person: whole, or masked.
 *
 * The rows are the place's log as the page read it: kept after the mock
 * stops, with a line that says so, and emptied when it starts again. The
 * foot says how many calls a log keeps.
 */

import type { MockCallViewWire } from '@openheaders/core/bridge';
import { MOCK_LOG_ROWS } from '@openheaders/core/mock';
import type { Mock } from '@openheaders/core/types';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { Empty } from 'antd';
import type React from 'react';
import type { MockCallsReading } from '../../data/mock-calls-store';
import { methodTag } from '../sidebar/icons';
import MockCallPane from './MockCallPane';
import { describeCallAnswer, formatCallTime } from './mock-log-words';
import { mockReadRefusalSentence } from './mock-run-words';
import { statusTone } from './status-tone';
import { type OpenedMockCall, useMockCallDetail } from './use-mock-calls';

interface MockLogTabProps {
  workspaceId: string | null;
  /** The mock as saved: a row's route and answer are named from it. */
  mock: Mock;
  /** The place the calls are read from; `null` = this engine's own door. */
  backendId: string | null;
  /** The view a pressed row opens its call in. */
  callView: MockCallViewWire;
  running: boolean;
  reading: MockCallsReading;
  opened: OpenedMockCall | null;
  onOpen: (opened: OpenedMockCall | null) => void;
  onOpenRoute: (routeUid: string) => void;
}

const MockLogTab: React.FC<MockLogTabProps> = ({
  workspaceId,
  mock,
  backendId,
  callView,
  running,
  reading,
  opened,
  onOpen,
  onOpenRoute,
}) => {
  const { locale, t } = useLocale();
  const { startedAt, calls, refused } = reading;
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
        {mockReadRefusalSentence(refused, t)}
      </div>
    );

  if (calls.length === 0 || startedAt === null) {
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
      {!running && (
        <div className="oh-mock-run-line" data-testid="mock-log-stopped">
          {t('workbench.editors.mock.log.stopped')}
        </div>
      )}
      <div className="oh-mock-log" data-testid="mock-log" data-opened={openedRow !== null ? 'true' : undefined}>
        <div className="oh-mock-log-list">
          <div className="oh-wf-card-columns oh-mock-log-grid oh-mock-log-head">
            <span>{t('workbench.editors.mock.log.colTime')}</span>
            <span />
            <span>{t('workbench.editors.mock.when.source.path')}</span>
            <span className="oh-mock-log-answer">{t('workbench.editors.mock.log.colAnswer')}</span>
            <span className="oh-mock-log-status">{t('workbench.editors.mock.answer.status')}</span>
          </div>
          {[...calls].reverse().map((row) => {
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
              onOpenRoute={onOpenRoute}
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
