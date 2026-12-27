/**
 * MockRouteList — a mock's routes in the order they stand, then what
 * adds one. A row's grip drags a route to its place, its mark removes
 * it; a press of a row shows that route. The Routes tab draws the list
 * beside the route shown, and under its picker line where the two do
 * not fit side by side — the same rows in both.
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
import { Button, Dropdown, theme } from 'antd';
import type React from 'react';
import { newAnswersRoute, newListRoute } from './mock-draft';
import { mockRouteLabel, mockRouteTag } from './route-face';

// A row moves up and down its list alone.
const restrictVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** What a list's test ids start with: the list beside the route, or the one under the picker line. */
export type MockRouteListId = 'mock' | 'mock-picker';

interface MockRouteListProps {
  routes: readonly MockRoute[];
  /** The route the tab shows. */
  shownUid: string;
  onChange: (routes: MockRoute[]) => void;
  onSelect: (routeUid: string) => void;
  onAdd: (route: KnownMockRoute) => void;
  id: MockRouteListId;
}

interface RouteRowProps {
  route: MockRoute;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  id: MockRouteListId;
}

const RouteRow: React.FC<RouteRowProps> = ({ route, selected, onSelect, onRemove, id }) => {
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
      data-testid={`${id}-route-${route.uid}`}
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
        data-testid={`${id}-route-grip-${route.uid}`}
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
        data-testid={`${id}-route-remove-${route.uid}`}
      />
    </div>
  );
};

const MockRouteList: React.FC<MockRouteListProps> = ({ routes, shownUid, onChange, onSelect, onAdd, id }) => {
  const t = useT();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over === null || active.id === over.id) return;
    const from = routes.findIndex((route) => route.uid === active.id);
    const to = routes.findIndex((route) => route.uid === over.id);
    if (from !== -1 && to !== -1) onChange(arrayMove([...routes], from, to));
  };

  return (
    <>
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
              selected={route.uid === shownUid}
              onSelect={() => onSelect(route.uid)}
              onRemove={() => onChange(routes.filter((held) => held.uid !== route.uid))}
              id={id}
            />
          ))}
        </SortableContext>
      </DndContext>
      <Dropdown
        trigger={['click']}
        menu={{
          items: [
            {
              key: 'route',
              label: t('workbench.editors.mock.routes.addRoute'),
              onClick: () => onAdd(newAnswersRoute()),
            },
            { key: 'list', label: t('workbench.editors.mock.routes.addList'), onClick: () => onAdd(newListRoute()) },
          ],
        }}
      >
        <Button type="link" size="small" className="oh-mock-route-add" data-testid={`${id}-routes-add`}>
          {t('workbench.editors.mock.routes.add')}
          <DownOutlined style={{ fontSize: 9 }} />
        </Button>
      </Dropdown>
    </>
  );
};

export default MockRouteList;
