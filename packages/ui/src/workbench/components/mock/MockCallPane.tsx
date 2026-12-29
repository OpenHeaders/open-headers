/**
 * MockCallPane — one call opened in the Log tab (the mocks plan, ruling
 * 31): its line — method, path, status, what answered it, the way to
 * that route and the mark that sends the call again from a new request
 * — then its two halves, the call and the reply. A half
 * is its headers as plain rows (the call's query before them) and its
 * body in the timelines' own message viewer.
 *
 * Where the Log has room the call sits beside the list and its line
 * ends in a close mark; in a pane too narrow for the two it takes the
 * pane, under the way back to the list. Both are mounted, and the
 * stylesheet shows the one its face uses (`.oh-mock-log`).
 *
 * Read from the place when the row is pressed — whole, or masked for a
 * person the place gives no more. A call the log gave up, bodies the
 * place no longer keeps and a place that could not be asked are each
 * said in a line; a masked call was never to carry its bodies, and says
 * nothing of them.
 */

import { CloseOutlined, ExportOutlined, LeftOutlined } from '@ant-design/icons';
import type { MockCallBodiesWire, MockCallRowWire } from '@openheaders/core/bridge';
import type { MockCallPair } from '@openheaders/core/mock';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip, theme } from 'antd';
import type React from 'react';
import { Fragment, useState } from 'react';
import { buildHexDump, toBase64 } from '../request-editor/response/response-encoding';
import TimelineMessageViewer, {
  type TimelineViewerModes,
  useTimelineViewerModes,
} from '../shared/TimelineMessageViewer';
import { methodTag } from '../sidebar/icons';
import { type MockCallAnswerWords, type MockCallBody, mockCallBody } from './mock-log-words';
import { mockReadRefusalSentence } from './mock-run-words';
import type { MockCallToSend } from './route-request';
import { statusTone } from './status-tone';
import type { MockCallRead } from './use-mock-calls';

interface MockCallPaneProps {
  row: MockCallRowWire;
  words: MockCallAnswerWords;
  /** What the place answered for this call; `null` until it has. */
  read: MockCallRead | null;
  /** The place the call was read from is the workspace's server. */
  atServer: boolean;
  onOpenRoute: (routeUid: string) => void;
  /** Send the call again from a new request — the mark on its line. Absent = no mark. */
  onOpenRequest?: (call: MockCallToSend) => void;
  onClose: () => void;
}

const Pairs: React.FC<{ pairs: readonly MockCallPair[] }> = ({ pairs }) => (
  <div className="oh-mock-call-pairs oh-wf-code">
    {pairs.map((pair, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: a call's pairs are positional and never change
      <Fragment key={index}>
        <span className="oh-wf-quiet">{pair.key}</span>
        <span>{pair.value}</span>
      </Fragment>
    ))}
  </div>
);

interface HalfProps {
  side: 'call' | 'reply';
  /** The viewer's place among the pane's two. */
  index: number;
  title: string;
  query?: readonly MockCallPair[];
  headers: readonly MockCallPair[];
  /** `null` once the place gave the bodies up. */
  body: MockCallBody | null;
  viewers: TimelineViewerModes;
  wrapLines: boolean;
  onWrapLinesChange: (wrap: boolean) => void;
}

const Half: React.FC<HalfProps> = ({
  side,
  index,
  title,
  query,
  headers,
  body,
  viewers,
  wrapLines,
  onWrapLinesChange,
}) => {
  const t = useT();
  return (
    <section className="oh-mock-call-half" data-testid={`mock-${side}`}>
      <h4 className="oh-mock-call-title">{title}</h4>
      {query !== undefined && query.length > 0 && (
        <>
          <div className="oh-mock-section-head">
            <span className="oh-wf-label">{t('workbench.editors.mock.when.source.query')}</span>
          </div>
          <Pairs pairs={query} />
        </>
      )}
      <div className="oh-mock-section-head">
        <span className="oh-wf-label">{t('workbench.editors.mock.answer.headers')}</span>
      </div>
      {headers.length === 0 ? (
        <span className="oh-wf-quiet oh-mock-section-hint">{t('workbench.editors.mock.log.noHeaders')}</span>
      ) : (
        <Pairs pairs={headers} />
      )}
      {body !== null && (
        <>
          <div className="oh-mock-section-head">
            <span className="oh-wf-label">{t('workbench.editors.mock.answer.body')}</span>
          </div>
          {body.text === '' ? (
            <span className="oh-wf-quiet oh-mock-section-hint">{t('workbench.editors.mock.log.noBody')}</span>
          ) : (
            // The viewer closes its half: no line under it, as under a timeline's last row.
            <div className="oh-stream-last-row">
              <TimelineMessageViewer
                text={body.text}
                defaultFormat={body.format}
                hexDump={() => buildHexDump(body.bytes())}
                base64={() => toBase64(body.bytes())}
                mode={viewers.modeOf(index, body.binary)}
                onModeChange={(mode) => viewers.setMode(index, mode)}
                wrapLines={wrapLines}
                onWrapLinesChange={onWrapLinesChange}
                actionsRef={viewers.actionsOf(index)}
                testIdPrefix={`mock-${side}`}
              />
            </div>
          )}
        </>
      )}
    </section>
  );
};

function bodiesOf(
  bodies: MockCallBodiesWire | null,
  callHeaders: readonly MockCallPair[],
  replyHeaders: readonly MockCallPair[],
): { call: MockCallBody; reply: MockCallBody } | null {
  if (bodies === null) return null;
  return {
    call: mockCallBody(bodies.call, bodies.callEncoding, callHeaders),
    reply: mockCallBody(bodies.reply, undefined, replyHeaders),
  };
}

const MockCallPane: React.FC<MockCallPaneProps> = ({
  row,
  words,
  read,
  atServer,
  onOpenRoute,
  onOpenRequest,
  onClose,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const viewers = useTimelineViewerModes();
  const [wrapLines, setWrapLines] = useState(true);
  const routeUid = words.route?.uid ?? null;
  const detail = read?.detail ?? null;
  const bodies = detail === null ? null : bodiesOf(detail.bodies, detail.callHeaders, detail.replyHeaders);

  return (
    <div className="oh-mock-call" data-testid="mock-call-pane">
      <Button
        className="oh-mock-call-back"
        type="link"
        size="small"
        icon={<LeftOutlined style={{ fontSize: 10 }} />}
        onClick={onClose}
        data-testid="mock-call-back"
      >
        {t('workbench.editors.mock.log.allCalls')}
      </Button>
      <div className="oh-mock-call-head">
        {methodTag(row.method)}
        <span className="oh-mock-route-path">{row.path}</span>
        <span className="oh-mock-status" style={{ color: statusTone(row.status) }}>
          {row.status}
        </span>
        <span className={words.missed ? 'oh-mock-note' : 'oh-mock-call-answer'} data-testid="mock-call-answer">
          {words.text}
        </span>
        {routeUid !== null && (
          <Button type="link" size="small" data-testid="mock-call-open-route" onClick={() => onOpenRoute(routeUid)}>
            {t('workbench.editors.mock.log.openRoute')}
          </Button>
        )}
        {onOpenRequest !== undefined && (
          <Tooltip title={t('workbench.editors.mock.openRequest')}>
            <button
              type="button"
              className="oh-mock-address-open"
              data-testid="mock-call-open-request"
              aria-label={t('workbench.editors.mock.openRequest')}
              onClick={() =>
                onOpenRequest({
                  method: row.method,
                  path: row.path,
                  query: detail?.query ?? [],
                  body: bodies === null || bodies.call.binary ? null : bodies.call,
                })
              }
            >
              <ExportOutlined />
            </button>
          </Tooltip>
        )}
        <Button
          type="text"
          size="small"
          icon={<CloseOutlined style={{ fontSize: 10 }} />}
          onClick={onClose}
          style={{ color: token.colorTextTertiary }}
          aria-label={t('shared.action.close')}
          data-testid="mock-call-close"
        />
      </div>
      {read !== null && read.refused !== null && (
        <div className="oh-wf-quiet" data-testid="mock-call-refused">
          {mockReadRefusalSentence(read.refused, t, atServer)}
        </div>
      )}
      {read !== null && read.refused === null && detail === null && (
        <div className="oh-wf-quiet" data-testid="mock-call-gone">
          {t('workbench.editors.mock.log.callGone')}
        </div>
      )}
      {detail !== null && (
        <>
          <div className="oh-mock-call-halves">
            <Half
              side="call"
              index={0}
              title={t('workbench.editors.mock.log.call')}
              query={detail.query}
              headers={detail.callHeaders}
              body={bodies?.call ?? null}
              viewers={viewers}
              wrapLines={wrapLines}
              onWrapLinesChange={setWrapLines}
            />
            <Half
              side="reply"
              index={1}
              title={t('workbench.editors.mock.log.reply')}
              headers={detail.replyHeaders}
              body={bodies?.reply ?? null}
              viewers={viewers}
              wrapLines={wrapLines}
              onWrapLinesChange={setWrapLines}
            />
          </div>
          {bodies === null && read?.view === 'raw' && (
            <div className="oh-wf-quiet oh-mock-section-hint" data-testid="mock-call-bodies-gone">
              {t('workbench.editors.mock.log.bodiesGone')}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MockCallPane;
