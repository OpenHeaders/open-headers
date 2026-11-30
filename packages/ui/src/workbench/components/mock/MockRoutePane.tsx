/**
 * MockRoutePane — the Routes tab's right pane: one route. A route with
 * answers is its method and path, then its answers in the order they
 * are tried, one open at a time. A list route is its path and the rows
 * the list starts from. A route of a kind this build does not know is
 * said to be so, and kept as it is.
 *
 * A path is text as it is stored: it is never a template and never
 * resolved. One that does not read is said in words — the route then
 * answers no call.
 */

import type { DragEndEvent, Modifier } from '@dnd-kit/core';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  addAnswer,
  isKnownRoute,
  neverGivenAnswerUids,
  parseRoutePath,
  patchAnswer,
  patchRoute,
  removeAnswer,
} from '@openheaders/core/mock';
import type { AnswersMockRoute, KnownMockRoute, ListMockRoute, MockRoute } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Input, Select } from 'antd';
import type React from 'react';
import { useState } from 'react';
import CodeEditor from '../shared/CodeEditor';
import { routeTag } from '../sidebar/icons';
import MockAnswerCard from './MockAnswerCard';
import { newAnswer, seedRowsAreList } from './mock-draft';
import { LIST_ROUTE_TAG } from './route-face';

// The verbs a route is most often written for. A route stored with another keeps it.
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

// A path as a caller writes it — raw by design.
const PATH_EXAMPLE = '/notes/:id';

// A row moves up and down its list alone.
const restrictVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

interface MockRoutePaneProps {
  route: MockRoute;
  onChange: (route: KnownMockRoute) => void;
}

const PathField: React.FC<{ path: string; onChange: (path: string) => void }> = ({ path, onChange }) => (
  <Input
    size="small"
    className="oh-wf-code"
    style={{ flex: 1, minWidth: 0 }}
    placeholder={PATH_EXAMPLE}
    status={parseRoutePath(path) === null ? 'error' : undefined}
    data-testid="mock-route-path"
    value={path}
    onChange={(e) => onChange(e.target.value)}
  />
);

const AnswersRoute: React.FC<{ route: AnswersMockRoute; onChange: (route: AnswersMockRoute) => void }> = ({
  route,
  onChange,
}) => {
  const t = useT();
  const [openUid, setOpenUid] = useState<string | null>(() => route.answers[0]?.uid ?? null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const neverGiven = neverGivenAnswerUids(route.answers);
  const methods = METHODS.includes(route.method) ? METHODS : [...METHODS, route.method];

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over === null || active.id === over.id) return;
    const from = route.answers.findIndex((answer) => answer.uid === active.id);
    const to = route.answers.findIndex((answer) => answer.uid === over.id);
    if (from !== -1 && to !== -1) onChange({ ...route, answers: arrayMove(route.answers, from, to) });
  };

  return (
    <>
      <div className="oh-mock-route-bar">
        <Select
          size="small"
          style={{ width: 104, flexShrink: 0 }}
          data-testid="mock-route-method"
          aria-label={t('workbench.editors.mock.route.method')}
          value={route.method}
          options={methods.map((method) => ({ value: method, label: method }))}
          onChange={(method: string) => onChange(patchRoute(route, { method }))}
        />
        <PathField path={route.path} onChange={(path) => onChange(patchRoute(route, { path }))} />
      </div>
      {parseRoutePath(route.path) === null && (
        <div className="oh-mock-note oh-mock-note--line" data-testid="mock-route-path-unread">
          {t('workbench.editors.mock.route.pathUnread')}
        </div>
      )}
      <div className="oh-mock-section-head">
        <span className="oh-wf-label">{t('workbench.editors.mock.answers.title')}</span>
        <span className="oh-wf-quiet oh-mock-section-hint">{t('workbench.editors.mock.answers.hint')}</span>
        <Button
          type="link"
          size="small"
          data-testid="mock-answer-add"
          onClick={() => {
            const answer = newAnswer();
            onChange(addAnswer(route, answer));
            setOpenUid(answer.uid);
          }}
        >
          {t('workbench.editors.mock.answers.add')}
        </Button>
      </div>
      {route.answers.length === 0 && (
        <div className="oh-wf-quiet oh-mock-section-hint" data-testid="mock-answers-empty">
          {t('workbench.editors.mock.answers.empty')}
        </div>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictVertical]}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={route.answers.map((answer) => answer.uid)} strategy={verticalListSortingStrategy}>
          {route.answers.map((answer) => (
            <MockAnswerCard
              key={answer.uid}
              answer={answer}
              open={openUid === answer.uid}
              neverGiven={neverGiven.has(answer.uid)}
              onToggle={() => setOpenUid((current) => (current === answer.uid ? null : answer.uid))}
              onChange={(patch) => onChange(patchAnswer(route, answer.uid, patch))}
              onRemove={() => onChange(removeAnswer(route, answer.uid))}
            />
          ))}
        </SortableContext>
      </DndContext>
    </>
  );
};

const ListRoute: React.FC<{ route: ListMockRoute; onChange: (route: ListMockRoute) => void }> = ({
  route,
  onChange,
}) => {
  const t = useT();
  return (
    <>
      <div className="oh-mock-route-bar">
        <span className="oh-mock-route-kind">{routeTag(LIST_ROUTE_TAG)}</span>
        <PathField path={route.path} onChange={(path) => onChange(patchRoute(route, { path }))} />
      </div>
      {parseRoutePath(route.path) === null && (
        <div className="oh-mock-note oh-mock-note--line" data-testid="mock-route-path-unread">
          {t('workbench.editors.mock.route.pathUnread')}
        </div>
      )}
      <div className="oh-wf-quiet oh-mock-section-hint oh-mock-list-hint">{t('workbench.editors.mock.list.hint')}</div>
      <div className="oh-mock-section-head">
        <span className="oh-wf-label">{t('workbench.editors.mock.list.seedRows')}</span>
      </div>
      {/* Seed rows are never resolved: the buffer carries no variable plane. */}
      <CodeEditor
        language="json"
        value={route.seedRows}
        onChange={(seedRows) => onChange(patchRoute(route, { seedRows }))}
        minHeight={200}
        variableAutoComplete={false}
      />
      {!seedRowsAreList(route.seedRows) && (
        <div className="oh-mock-note oh-mock-note--line" data-testid="mock-list-seed-unread">
          {t('workbench.editors.mock.list.seedUnread')}
        </div>
      )}
    </>
  );
};

const MockRoutePane: React.FC<MockRoutePaneProps> = ({ route, onChange }) => {
  const t = useT();
  if (!isKnownRoute(route)) {
    return (
      <div className="oh-wf-quiet" data-testid="mock-route-unknown">
        {t('workbench.editors.mock.route.unknown', { kind: route.kind })}
      </div>
    );
  }
  return route.kind === 'list' ? (
    <ListRoute route={route} onChange={onChange} />
  ) : (
    <AnswersRoute route={route} onChange={onChange} />
  );
};

export default MockRoutePane;
