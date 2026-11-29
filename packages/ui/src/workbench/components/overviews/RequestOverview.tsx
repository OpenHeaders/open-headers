/**
 * RequestOverview — the Overview section of a request collection or a
 * request folder ({@link RequestContainerEditor}): what the container
 * holds, as a list.
 *
 * At rest the list is the container's own level, in the tree's order:
 * a folder with how many requests it holds, a request with its kind
 * and its address. A search or a kind filter reaches every request
 * inside at any depth, and a row says which folder it lives in.
 *
 * The head (the description, the search, the kinds, Add request) stays;
 * only the list scrolls, and it mounts the rows in view alone
 * (`shared/virtual-window`) — a collection of any size draws as a short
 * one does. The model is built once per change of the tree
 * (`request-overview-model`), so a keystroke costs one `includes` a
 * request.
 *
 * The keyboard: Up / Down walk the rows from the search field or the
 * list, Enter opens the row they stand on, Esc empties the search.
 */

import { FolderOutlined, PlusOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons';
import type { HttpMethod } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { findFolderByUid } from '@openheaders/ui/shared/variables';
import { useFixedRowWindow } from '@openheaders/ui/shared/virtual-window';
import { Button, Dropdown, Empty, Input } from 'antd';
import type React from 'react';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { requestKindAddMenuItems } from '../../request-kind-menu';
import { METHOD_COLORS, REQUEST_KIND_COLORS } from '../sidebar/icons';
import { highlightLabel } from '../sidebar/search-highlight';
import {
  buildOverviewModel,
  type OverviewMark,
  type OverviewRow,
  markVerb,
  matchingRequests,
} from './request-overview-model';

type CreateContext = { collectionId: string; folderPath?: string };

export interface RequestOverviewProps {
  kind: 'collection' | 'folder';
  /** The request collection's uid or the request folder's, per `kind`. */
  uid: string;
  onSelectRequest: (uid: string, name: string, method: HttpMethod) => void;
  onSelectGrpcRequest: (uid: string, name: string) => void;
  onSelectWebSocketRequest: (uid: string, name: string, flavor?: 'raw' | 'socketio') => void;
  onSelectMqttRequest: (uid: string, name: string) => void;
  onSelectGraphqlRequest: (uid: string, name: string) => void;
  onCreateRequest: (context: CreateContext) => void;
  /** Sibling protocol creates — wired by hosts that author them, so
   *  "Add request" offers the kinds the sidebar's `+` does. */
  onCreateGrpcRequest?: (context: CreateContext) => void;
  onCreateWebSocketRequest?: (context: CreateContext & { flavor: 'raw' | 'socketio' }) => void;
  onCreateMqttRequest?: (context: CreateContext) => void;
  onCreateGraphqlRequest?: (context: CreateContext) => void;
  onOpenFolderOverview: (uid: string, name: string) => void;
}

/** One row's height — the window's and the stylesheet's (`.oh-overview-row`). */
const ROW_PX = 32;

const FAMILY_COLORS: Readonly<Record<string, string>> = {
  grpc: REQUEST_KIND_COLORS.grpc,
  websocket: REQUEST_KIND_COLORS.websocket,
  socketio: REQUEST_KIND_COLORS.socketio,
  mqtt: REQUEST_KIND_COLORS.mqtt,
  graphql: REQUEST_KIND_COLORS.graphql,
};

/** The sidebar's own tint for a kind; a verb it has none for reads in the text colour. */
function markColor(mark: OverviewMark): string {
  const verb = markVerb(mark);
  if (verb === null) return FAMILY_COLORS[mark.key] ?? 'var(--ant-color-text)';
  return METHOD_COLORS[verb] ?? 'var(--ant-color-text)';
}

const Mark: React.FC<{ mark: OverviewMark }> = ({ mark }) => (
  <span className="oh-overview-mark" style={{ color: markColor(mark) }}>
    {mark.label}
  </span>
);

interface RowProps {
  index: number;
  row: OverviewRow;
  /** What the search lights in the name and the address. */
  query: string;
  /** The row says which folder it lives in — a search's or a filter's row. */
  located: boolean;
  onCursor: boolean;
  /** A folder's count, already in words. */
  folderMeta: string;
}

const Row = memo(function Row({ index, row, query, located, onCursor, folderMeta }: RowProps) {
  if (row.kind === 'folder') {
    return (
      <div
        role="option"
        id={`oh-overview-row-${index}`}
        aria-selected={onCursor}
        data-row={index}
        className="oh-overview-row oh-overview-row--folder"
      >
        <span className="oh-overview-mark">
          <FolderOutlined />
        </span>
        <span className="oh-overview-name">{row.folder.name}</span>
        <span />
        <span className="oh-overview-meta">
          {folderMeta}
          <RightOutlined />
        </span>
      </div>
    );
  }
  const { request } = row;
  return (
    <div
      role="option"
      id={`oh-overview-row-${index}`}
      aria-selected={onCursor}
      data-row={index}
      className="oh-overview-row"
    >
      <Mark mark={request.mark} />
      <span className="oh-overview-name">{highlightLabel(request.name, query)}</span>
      <span className="oh-overview-address">{highlightLabel(request.address, query)}</span>
      {located && request.folders.length > 0 ? (
        <span className="oh-overview-meta">
          <FolderOutlined />
          {request.folders.join(' / ')}
        </span>
      ) : (
        <span />
      )}
    </div>
  );
});

const NO_KINDS: ReadonlySet<string> = new Set();

const RequestOverview: React.FC<RequestOverviewProps> = ({
  kind,
  uid,
  onSelectRequest,
  onSelectGrpcRequest,
  onSelectWebSocketRequest,
  onSelectMqttRequest,
  onSelectGraphqlRequest,
  onCreateRequest,
  onCreateGrpcRequest,
  onCreateWebSocketRequest,
  onCreateMqttRequest,
  onCreateGraphqlRequest,
  onOpenFolderOverview,
}) => {
  const t = useT();
  const { collectionTrees, requests, grpcRequests, websocketRequests, mqttRequests, graphqlRequests } = useRequests();

  // The container: its children, where a new request lands, and — a collection's alone — its description.
  const container = useMemo(() => {
    if (kind === 'collection') {
      const collection = collectionTrees.find((each) => each.uid === uid);
      if (collection === undefined) return null;
      const create: CreateContext = { collectionId: collection.uid };
      return { nodes: collection.tree, create, description: collection.description ?? null };
    }
    const found = findFolderByUid(uid, { ruleTrees: [], requestTrees: collectionTrees, templateTrees: [] });
    if (found === null) return null;
    const create: CreateContext = { collectionId: found.collectionUid, folderPath: found.folder.path };
    return { nodes: found.folder.children, create, description: null };
  }, [kind, uid, collectionTrees]);

  // Where each request goes, by uid — the tree carries a request's name and kind, never its address.
  const addresses = useMemo(() => {
    const byUid = new Map<string, string>();
    for (const each of requests) byUid.set(each.uid, each.url);
    for (const each of grpcRequests) {
      const rpc = each.method ? ` · ${each.method.service.split('.').pop()}/${each.method.rpc}` : '';
      byUid.set(each.uid, `${each.url}${rpc}`);
    }
    for (const each of websocketRequests) byUid.set(each.uid, each.url);
    for (const each of mqttRequests) byUid.set(each.uid, each.url);
    for (const each of graphqlRequests) byUid.set(each.uid, each.url);
    return byUid;
  }, [requests, grpcRequests, websocketRequests, mqttRequests, graphqlRequests]);

  const model = useMemo(
    () => (container === null ? null : buildOverviewModel(container.nodes, (each) => addresses.get(each) ?? '')),
    [container, addresses],
  );

  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<ReadonlySet<string>>(NO_KINDS);
  const narrowed = query.trim() !== '' || kinds.size > 0;

  const rows = useMemo((): readonly OverviewRow[] => {
    if (model === null) return [];
    if (!narrowed) return model.level;
    return matchingRequests(model.requests, query, kinds).map((request): OverviewRow => ({ kind: 'request', request }));
  }, [model, narrowed, query, kinds]);

  const listRef = useRef<HTMLDivElement>(null);
  const rowWindow = useFixedRowWindow(listRef, rows.length, ROW_PX);

  // The row the keyboard stands on; none until an arrow is pressed.
  const [cursor, setCursor] = useState<number | null>(null);

  // A search or a filter is a new list: read from its top, the cursor on no row.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the search and the kinds are what make the list new
  useLayoutEffect(() => {
    setCursor(null);
    if (listRef.current !== null) listRef.current.scrollTop = 0;
    rowWindow.remeasure();
  }, [query, kinds, uid]);

  const open = useCallback(
    (row: OverviewRow | undefined): void => {
      if (row === undefined) return;
      if (row.kind === 'folder') {
        onOpenFolderOverview(row.folder.uid, row.folder.name);
        return;
      }
      const { request } = row;
      const { uid: requestUid, name, type } = request;
      if (type === 'request' && request.method !== undefined) onSelectRequest(requestUid, name, request.method);
      else if (type === 'grpc-request') onSelectGrpcRequest(requestUid, name);
      else if (type === 'websocket-request') onSelectWebSocketRequest(requestUid, name, request.flavor);
      else if (type === 'mqtt-request') onSelectMqttRequest(requestUid, name);
      else if (type === 'graphql-request') onSelectGraphqlRequest(requestUid, name);
    },
    [
      onOpenFolderOverview,
      onSelectRequest,
      onSelectGrpcRequest,
      onSelectWebSocketRequest,
      onSelectMqttRequest,
      onSelectGraphqlRequest,
    ],
  );

  const handleListClick = (event: React.MouseEvent): void => {
    const hit = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-row]') : null;
    if (hit !== null) open(rows[Number(hit.dataset.row)]);
  };

  // Up / Down walk the rows and Enter opens the one they stand on — from the search field and from the list alike.
  const handleKeys = (event: React.KeyboardEvent): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (rows.length === 0) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const from = cursor ?? (step === 1 ? -1 : rows.length);
      const next = Math.min(rows.length - 1, Math.max(0, from + step));
      setCursor(next);
      const top = rowWindow.scrollTopFor(next, 'nearest');
      if (top !== null && listRef.current !== null) {
        listRef.current.scrollTop = top;
        rowWindow.remeasure();
      }
    } else if (event.key === 'Enter' && cursor !== null) {
      event.preventDefault();
      open(rows[cursor]);
    }
  };

  const toggleKind = (key: string): void =>
    setKinds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const clear = (): void => {
    setQuery('');
    setKinds(NO_KINDS);
  };

  // A kind no request is of any more leaves the filter with it.
  useEffect(() => {
    if (model === null || kinds.size === 0) return;
    const held = new Set(model.marks.map((mark) => mark.key));
    if ([...kinds].every((key) => held.has(key))) return;
    setKinds(new Set([...kinds].filter((key) => held.has(key))));
  }, [model, kinds]);

  // "Add request" opens the protocol picker rather than acting — the kinds the container's row offers on its `+`.
  const addMenuItems = useMemo(() => {
    if (container === null) return [];
    const context = container.create;
    return requestKindAddMenuItems(
      {
        onAddRequest: () => onCreateRequest(context),
        ...(onCreateGrpcRequest ? { onAddGrpcRequest: () => onCreateGrpcRequest(context) } : {}),
        ...(onCreateWebSocketRequest
          ? {
              onAddWebSocketRequest: () => onCreateWebSocketRequest({ ...context, flavor: 'raw' }),
              onAddSocketIoRequest: () => onCreateWebSocketRequest({ ...context, flavor: 'socketio' }),
            }
          : {}),
        ...(onCreateMqttRequest ? { onAddMqttRequest: () => onCreateMqttRequest(context) } : {}),
        ...(onCreateGraphqlRequest ? { onAddGraphqlRequest: () => onCreateGraphqlRequest(context) } : {}),
      },
      t,
    );
  }, [
    container,
    onCreateRequest,
    onCreateGrpcRequest,
    onCreateWebSocketRequest,
    onCreateMqttRequest,
    onCreateGraphqlRequest,
    t,
  ]);

  if (container === null || model === null) {
    return (
      <div className="oh-overview oh-overview--empty">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            kind === 'collection'
              ? t('workbench.overview.empty.requestCollectionNotFound')
              : t('workbench.overview.empty.folderNotFound')
          }
        />
      </div>
    );
  }

  const addButton = (
    <Dropdown menu={{ items: addMenuItems }} trigger={['click']}>
      <Button size="small" icon={<PlusOutlined />}>
        {t('workbench.overview.action.addRequest')}
      </Button>
    </Dropdown>
  );

  if (model.level.length === 0) {
    return (
      <div className="oh-overview oh-overview--empty">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            kind === 'collection' ? t('workbench.overview.empty.noRequests') : t('workbench.overview.empty.noItems')
          }
        >
          {addButton}
        </Empty>
      </div>
    );
  }

  const total = model.requests.length;
  const mounted: React.ReactNode[] = [];
  for (let index = rowWindow.start; index < Math.min(rowWindow.end, rows.length); index += 1) {
    const row = rows[index];
    mounted.push(
      <Row
        key={row.kind === 'folder' ? row.folder.uid : row.request.uid}
        index={index}
        row={row}
        query={query.trim()}
        located={narrowed}
        onCursor={cursor === index}
        folderMeta={
          row.kind === 'folder' ? t('workbench.overview.stats.requests', { count: row.folder.requestCount }) : ''
        }
      />,
    );
  }

  return (
    <div className="oh-overview" onKeyDown={handleKeys}>
      <div className="oh-overview-head">
        {container.description ? <p className="oh-overview-description">{container.description}</p> : null}
        <div className="oh-overview-bar">
          {total > 0 ? (
            <Input
              size="small"
              allowClear
              className="oh-overview-search"
              data-testid="oh-overview-search"
              prefix={<SearchOutlined />}
              placeholder={t('workbench.overview.search.placeholder')}
              value={query}
              aria-controls="oh-overview-list"
              aria-activedescendant={cursor === null ? undefined : `oh-overview-row-${cursor}`}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && query !== '') {
                  event.stopPropagation();
                  setQuery('');
                }
              }}
            />
          ) : null}
          <span className="oh-overview-count" data-testid="oh-overview-count">
            {narrowed ? (
              <>
                {t('workbench.overview.filter.shownOf', { shown: rows.length, count: total })}
                <Button type="link" size="small" onClick={clear}>
                  {t('workbench.overview.filter.clear')}
                </Button>
              </>
            ) : (
              <>
                {t('workbench.overview.stats.requests', { count: total })}
                {model.folderCount > 0 ? (
                  <>
                    {' '}
                    {kind === 'collection'
                      ? t('workbench.overview.stats.foldersSuffix', { count: model.folderCount })
                      : t('workbench.overview.stats.subfoldersSuffix', { count: model.folderCount })}
                  </>
                ) : null}
              </>
            )}
          </span>
          {addButton}
        </div>
        {total > 0 ? (
          <fieldset className="oh-overview-kinds" aria-label={t('workbench.overview.filter.kinds')}>
            <button
              type="button"
              className="oh-overview-kind"
              aria-pressed={kinds.size === 0}
              data-testid="oh-overview-kind-all"
              onClick={() => setKinds(NO_KINDS)}
            >
              {t('workbench.overview.filter.all')}
              <i>{total}</i>
            </button>
            {model.marks.map((mark) => (
              <button
                key={mark.key}
                type="button"
                className="oh-overview-kind"
                aria-pressed={kinds.has(mark.key)}
                data-testid={`oh-overview-kind-${mark.key}`}
                onClick={() => toggleKind(mark.key)}
              >
                <span style={{ color: markColor(mark) }}>{mark.label}</span>
                <i>{mark.count}</i>
              </button>
            ))}
          </fieldset>
        ) : null}
      </div>
      <div
        ref={listRef}
        id="oh-overview-list"
        role="listbox"
        tabIndex={0}
        aria-label={t('workbench.overview.caption.contents')}
        aria-activedescendant={cursor === null ? undefined : `oh-overview-row-${cursor}`}
        className="oh-overview-list"
        data-testid="oh-overview-list"
        data-total={rows.length}
        onScroll={rowWindow.onScroll}
        onClick={handleListClick}
      >
        {rows.length === 0 ? (
          <div className="oh-overview-none">
            <b>{t('workbench.overview.empty.noMatch')}</b>
            {t('workbench.overview.empty.noMatchHint')}
          </div>
        ) : (
          <div className="oh-overview-rows" style={{ height: rowWindow.spacerPx }}>
            <div style={{ transform: `translateY(${rowWindow.offsetPx}px)` }}>{mounted}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RequestOverview;
