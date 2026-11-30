/**
 * MockRoutesTab — a mock's routes in two panes: the routes on the left
 * in the order they stand, the route shown on the right. A row's grip
 * drags a route to its place, its mark removes it; the list's foot adds
 * a route or a list route. A mock with no route shows the two actions
 * alone.
 */

import { CloseOutlined, DownOutlined, HolderOutlined } from '@ant-design/icons';
import type { DragEndEvent, Modifier } from '@dnd-kit/core';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { isKnownRoute } from '@openheaders/core/mock';
import type { KnownMockRoute, MockRoute } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Dropdown, Empty, theme } from 'antd';
import type React from 'react';
import MockRoutePane from './MockRoutePane';
import { newAnswersRoute, newListRoute } from './mock-draft';
import { mockRouteLabel, mockRouteTag } from './route-face';

// A row moves up and down its list alone.
const restrictVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

interface MockRoutesTabProps {
  routes: readonly MockRoute[];
  onChange: (routes: MockRoute[]) => void;
  /** The route the right pane shows; absent or gone = the first. */
  selectedUid: string | undefined;
  onSelect: (routeUid: string) => void;
}

interface RouteRowProps {
  route: MockRoute;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}

const RouteRow: React.FC<RouteRowProps> = ({ route, selected, onSelect, onRemove }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: route.uid,
  });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the row is the route's press, made wide
    <div
      ref={setNodeRef}
      className="oh-mock-route-row"
      data-testid={`mock-route-${route.uid}`}
      data-selected={selected ? 'true' : undefined}
      data-dragging={isDragging ? 'true' : undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onClick={onSelect}
      onKeyDown={() => {}}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="oh-wf-steps-grip"
        data-testid={`mock-route-grip-${route.uid}`}
        {...attributes}
        {...listeners}
        onClick={(e) => e.stopPropagation()}
        aria-label={t('workbench.editors.live.panel.dragToReorder')}
      >
        <HolderOutlined />
      </button>
      {mockRouteTag(route)}
      <span className={isKnownRoute(route) ? 'oh-mock-route-path' : 'oh-mock-route-path oh-wf-quiet'}>
        {mockRouteLabel(route)}
      </span>
      <Button
        className="oh-mock-route-remove"
        type="text"
        size="small"
        icon={<CloseOutlined style={{ fontSize: 10 }} />}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        style={{ color: token.colorTextTertiary }}
        aria-label={t('workbench.editors.mock.routes.remove')}
        data-testid={`mock-route-remove-${route.uid}`}
      />
    </div>
  );
};

const MockRoutesTab: React.FC<MockRoutesTabProps> = ({ routes, onChange, selectedUid, onSelect }) => {
  const t = useT();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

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

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over === null || active.id === over.id) return;
    const from = routes.findIndex((route) => route.uid === active.id);
    const to = routes.findIndex((route) => route.uid === over.id);
    if (from !== -1 && to !== -1) onChange(arrayMove([...routes], from, to));
  };

  return (
    <div className="oh-mock-routes" data-testid="mock-routes">
      <div className="oh-mock-route-list">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictVertical]}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={routes.map((route) => route.uid)} strategy={verticalListSortingStrategy}>
            {routes.map((route) => (
              <RouteRow
                key={route.uid}
                route={route}
                selected={route.uid === shown.uid}
                onSelect={() => onSelect(route.uid)}
                onRemove={() => onChange(routes.filter((held) => held.uid !== route.uid))}
              />
            ))}
          </SortableContext>
        </DndContext>
        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              { key: 'route', label: t('workbench.editors.mock.routes.addRoute'), onClick: () => add(newAnswersRoute()) },
              { key: 'list', label: t('workbench.editors.mock.routes.addList'), onClick: () => add(newListRoute()) },
            ],
          }}
        >
          <Button type="link" size="small" className="oh-mock-route-add" data-testid="mock-routes-add">
            {t('workbench.editors.mock.routes.add')}
            <DownOutlined style={{ fontSize: 9 }} />
          </Button>
        </Dropdown>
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
