/**
 * MockStateTab — a running mock's state (the mocks plan, rulings 3 and
 * 32): one section a list route — the route, how many rows it holds, and
 * the rows as JSON, read-only, in the timelines' own message viewer:
 * what GET on the list answers.
 *
 * The lists are the place's store as the page read it. One Clear puts
 * every list back to its seed rows: the store is one a mock, so the
 * button is the tab's, not a list's — drawn, with its line, only where
 * the place takes a Clear from the person. A mock that does not run
 * keeps no state, and the tab says so.
 */

import type { MockListStateWire } from '@openheaders/core/bridge';
import type { Mock } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Empty } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import type { MockStateReading } from '../../data/mock-state-store';
import { buildHexDump, encodeBodyBytes, toBase64 } from '../request-editor/response/response-encoding';
import TimelineMessageViewer, {
  type TimelineViewerModes,
  useTimelineViewerModes,
} from '../shared/TimelineMessageViewer';
import { routeTag } from '../sidebar/icons';
import { mockReadRefusalSentence } from './mock-run-words';
import { LIST_ROUTE_TAG, mockRouteLabel } from './route-face';

interface MockStateTabProps {
  /** The mock as saved: a list is named by its route there. */
  mock: Mock;
  running: boolean;
  reading: MockStateReading;
  /** The place the state was read from is the workspace's server. */
  atServer: boolean;
  mayClear: boolean;
  onClear: () => void;
}

interface StateListProps {
  list: MockListStateWire;
  /** The viewer's place among the tab's. */
  index: number;
  mock: Mock;
  viewers: TimelineViewerModes;
  wrapLines: boolean;
  onWrapLinesChange: (wrap: boolean) => void;
}

const StateList: React.FC<StateListProps> = ({ list, index, mock, viewers, wrapLines, onWrapLinesChange }) => {
  const t = useT();
  const route = mock.routes.find((held) => held.uid === list.routeUid);
  const text = useMemo(() => JSON.stringify(list.rows, null, 2), [list.rows]);
  return (
    <section className="oh-mock-state-list" data-testid={`mock-state-list-${list.routeUid}`}>
      <div className="oh-mock-state-head">
        {routeTag(LIST_ROUTE_TAG)}
        {route === undefined ? (
          <span className="oh-wf-quiet">{t('workbench.editors.mock.log.gone')}</span>
        ) : (
          <span className="oh-mock-route-path">{mockRouteLabel(route)}</span>
        )}
        <span className="oh-wf-quiet" data-testid="mock-state-rows">
          {t('workbench.editors.mock.state.rows', { count: list.rows.length })}
        </span>
      </div>
      {/* The viewer closes its section: no line under it, as under a timeline's last row. */}
      <div className="oh-stream-last-row">
        <TimelineMessageViewer
          text={text}
          defaultFormat="json"
          hexDump={() => buildHexDump(encodeBodyBytes(text))}
          base64={() => toBase64(encodeBodyBytes(text))}
          mode={viewers.modeOf(index, false)}
          onModeChange={(mode) => viewers.setMode(index, mode)}
          wrapLines={wrapLines}
          onWrapLinesChange={onWrapLinesChange}
          actionsRef={viewers.actionsOf(index)}
          testIdPrefix="mock-state"
        />
      </div>
    </section>
  );
};

const MockStateTab: React.FC<MockStateTabProps> = ({ mock, running, reading, atServer, mayClear, onClear }) => {
  const t = useT();
  const viewers = useTimelineViewerModes();
  const [wrapLines, setWrapLines] = useState(true);
  const { lists, refused } = reading;
  const refusedLine =
    refused === null ? null : (
      <div className="oh-mock-run-line" data-testid="mock-state-refused">
        {mockReadRefusalSentence(refused, t, atServer)}
      </div>
    );

  if (lists === null || lists.length === 0) {
    // A running mock whose state the page has not read yet says nothing of it.
    const sentence =
      lists !== null
        ? t('workbench.editors.mock.state.noLists')
        : running
          ? null
          : t('workbench.editors.mock.state.stopped');
    return (
      <>
        {refusedLine}
        {sentence !== null && (
          <div className="oh-mock-routes-empty" data-testid="mock-state-empty">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={sentence} />
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {refusedLine}
      <div className="oh-mock-state" data-testid="mock-state">
        {mayClear && (
          <div className="oh-mock-state-bar">
            <span className="oh-wf-quiet">{t('workbench.editors.mock.state.clearHint')}</span>
            <Button size="small" data-testid="mock-state-clear" onClick={onClear}>
              {t('workbench.editors.mock.state.clear')}
            </Button>
          </div>
        )}
        {lists.map((list, index) => (
          <StateList
            key={list.routeUid}
            list={list}
            index={index}
            mock={mock}
            viewers={viewers}
            wrapLines={wrapLines}
            onWrapLinesChange={setWrapLines}
          />
        ))}
      </div>
    </>
  );
};

export default MockStateTab;
