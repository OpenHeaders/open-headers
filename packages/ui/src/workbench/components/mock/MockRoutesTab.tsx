/**
 * MockRoutesTab — a mock's routes in two panes: the routes on the left
 * in the order they stand, the route shown on the right. A mock with no
 * route shows the two actions that add one, alone.
 *
 * Where the tab is too narrow for the two side by side the list folds
 * into one picker line over the route shown — the route's own face, and
 * under a press of it the same list, with its grips, its remove marks
 * and what adds a route. Which of the two shows is the stylesheet's
 * (`.oh-mock-routes`): both are mounted.
 */

import { DownOutlined } from '@ant-design/icons';
import { isKnownRoute } from '@openheaders/core/mock';
import type { KnownMockRoute, MockRoute } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Empty, Popover } from 'antd';
import type React from 'react';
import { useState } from 'react';
import MockRouteList from './MockRouteList';
import MockRoutePane from './MockRoutePane';
import { newAnswersRoute, newListRoute } from './mock-draft';
import { mockRouteLabel, mockRouteTag } from './route-face';

interface MockRoutesTabProps {
  routes: readonly MockRoute[];
  onChange: (routes: MockRoute[]) => void;
  /** The route the right pane shows; absent or gone = the first. */
  selectedUid: string | undefined;
  onSelect: (routeUid: string) => void;
}

const MockRoutesTab: React.FC<MockRoutesTabProps> = ({ routes, onChange, selectedUid, onSelect }) => {
  const t = useT();
  const [pickerOpen, setPickerOpen] = useState(false);

  const add = (route: KnownMockRoute) => {
    onChange([...routes, route]);
    onSelect(route.uid);
  };

  if (routes.length === 0) {
    return (
      <div className="oh-mock-routes-empty" data-testid="mock-routes-empty">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('workbench.editors.mock.routes.empty')}>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
            <Button size="small" type="primary" data-testid="mock-add-route" onClick={() => add(newAnswersRoute())}>
              {t('workbench.editors.mock.routes.addRoute')}
            </Button>
            <Button size="small" data-testid="mock-add-list-route" onClick={() => add(newListRoute())}>
              {t('workbench.editors.mock.routes.addList')}
            </Button>
          </div>
        </Empty>
      </div>
    );
  }

  const shown = routes.find((route) => route.uid === selectedUid) ?? routes[0];

  return (
    <div className="oh-mock-routes" data-testid="mock-routes">
      <div className="oh-mock-route-picker">
        <Popover
          content={
            <div className="oh-mock-route-picker-list" data-testid="mock-route-picker-list">
              <MockRouteList
                id="mock-picker"
                routes={routes}
                shownUid={shown.uid}
                onChange={onChange}
                onSelect={(uid) => {
                  onSelect(uid);
                  setPickerOpen(false);
                }}
                onAdd={(route) => {
                  add(route);
                  setPickerOpen(false);
                }}
              />
            </div>
          }
          trigger="click"
          placement="bottomLeft"
          arrow={false}
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          destroyOnHidden
          styles={{ container: { padding: 0 } }}
        >
          <button type="button" className="oh-mock-route-picker-face" data-testid="mock-route-picker">
            {mockRouteTag(shown)}
            <span className={isKnownRoute(shown) ? 'oh-mock-route-path' : 'oh-mock-route-path oh-wf-quiet'}>
              {mockRouteLabel(shown)}
            </span>
            <DownOutlined style={{ fontSize: 9 }} />
          </button>
        </Popover>
      </div>
      <div className="oh-mock-route-list">
        <MockRouteList
          id="mock"
          routes={routes}
          shownUid={shown.uid}
          onChange={onChange}
          onSelect={onSelect}
          onAdd={add}
        />
      </div>
      <div className="oh-mock-route-pane" data-testid="mock-route-pane">
        {/* Keyed by the route: which answer is open is the route's own. */}
        <MockRoutePane
          key={shown.uid}
          route={shown}
          onChange={(next) => onChange(routes.map((held) => (held.uid === next.uid ? next : held)))}
        />
      </div>
    </div>
  );
};

export default MockRoutesTab;
