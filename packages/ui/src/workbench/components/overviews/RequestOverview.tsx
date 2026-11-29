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
 * The search answers twice. A name or an address answers on the
 * keystroke, from the model. What a request HOLDS is read off the UI
 * thread (`use-content-search`) and its hits stand after the name
 * hits, each saying where it matched in its second column — the
 * editor tab, then the line, with the match in view at any width. A
 * row already shown never moves for a hit that arrives.
 *
 * The head (the description, the search, the kinds, Add request) stays;
 * only the list scrolls, and it mounts the rows in view alone — the
 * parts every Overview list shares (`overview-parts`), so a collection
 * of any size draws as a short one does. The model is built once per
 * change of the tree (`request-overview-model`), so a keystroke costs
 * one `includes` a request.
 *
 * The keyboard: Up / Down walk the rows from the search field or the
 * list, Enter opens the row they stand on, Esc empties the search.
 */

import { FolderOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons';
import type { HttpMethod } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import type { SearchDocInput, SearchFirstHit } from '@openheaders/ui/shared/search';
import { findFolderByUid } from '@openheaders/ui/shared/variables';
import { Button, Dropdown } from 'antd';
import type React from 'react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { requestKindAddMenuItems } from '../../request-kind-menu';
import { METHOD_COLORS, REQUEST_KIND_COLORS } from '../sidebar/icons';
import { highlightLabel } from '../sidebar/search-highlight';
import {
  OverviewChip,
  OverviewCount,
  OverviewEmpty,
  OverviewList,
  OverviewSearch,
  useOverviewRows,
} from './overview-parts';
import {
  buildOverviewModel,
  contentMatches,
  type OverviewMark,
  type OverviewRequestType,
  type OverviewRow,
  markVerb,
  matchingRequests,
} from './request-overview-model';
import {
  REQUEST_SEARCH_SOURCE,
  type RequestSearchDoc,
  requestDocInputs,
  requestSearchSection,
} from './request-search-docs';
import { searchAuthLabelKey, searchTabLabelKey } from './request-search-labels';
import { useContentSearch } from './use-content-search';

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

interface HitProps {
  hit: SearchFirstHit;
  type: OverviewRequestType;
  query: string;
}

/** How much of its line a hit shows before the match: enough to place it, little enough to leave the match the room. */
const HIT_LEAD_CHARS = 12;

/**
 * Where a request's content says the query: the editor tab, then the
 * line — a few characters before the match, the match, what follows.
 * What follows gives way first (the stylesheet's), and a split pane
 * drops the lead altogether, so the match is in view at any width; an
 * ellipsis stands wherever the line began before what is shown. An
 * authorization is named by its type; its value is never printed in a
 * list.
 */
const Hit: React.FC<HitProps> = ({ hit, type, query }) => {
  const t = useT();
  const { tab, authType } = requestSearchSection(hit.section);
  const tabKey = searchTabLabelKey(type, tab);
  const field = tabKey === null ? null : <span className="oh-overview-hit-field">{t(tabKey)}</span>;
  if (authType !== null) {
    const authKey = searchAuthLabelKey(authType);
    return (
      <span className="oh-overview-hit">
        {field}
        <span className="oh-overview-hit-name">{authKey === null ? '' : t(authKey)}</span>
      </span>
    );
  }
  const before = hit.cut ? hit.text.slice(0, hit.at) : hit.text.slice(0, hit.at).trimStart();
  const elided = hit.cut || before.length > HIT_LEAD_CHARS;
  const end = hit.at + hit.length;
  return (
    <span className="oh-overview-hit">
      {field}
      <span className="oh-overview-hit-text">
        {before === '' ? null : (
          <>
            <span className={elided ? 'oh-overview-hit-cut is-cut' : 'oh-overview-hit-cut'} aria-hidden />
            <span className="oh-overview-hit-before">{elided ? before.slice(-HIT_LEAD_CHARS) : before}</span>
          </>
        )}
        <span className="rules-sidebar-search-hit">{hit.text.slice(hit.at, end)}</span>
        <span className="oh-overview-hit-after">{highlightLabel(hit.text.slice(end), query)}</span>
      </span>
    </span>
  );
};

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
      {row.kind === 'hit' ? (
        <Hit hit={row.hit} type={request.type} query={query} />
      ) : (
        <span className="oh-overview-address">{highlightLabel(request.address, query)}</span>
      )}
      {located && request.folders.length > 0 ? (
        <span className="oh-overview-meta">
          <FolderOutlined />
          <span className="oh-overview-crumb">{request.folders.join(' / ')}</span>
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

  // What each request holds, as documents — built when a content search first asks, once per change of the data.
  const contentDocs = useMemo(() => {
    let built: readonly SearchDocInput<RequestSearchDoc>[] | null = null;
    return (): readonly SearchDocInput<RequestSearchDoc>[] => {
      built ??= requestDocInputs(model === null ? [] : model.requests, {
        requests,
        grpcRequests,
        websocketRequests,
        mqttRequests,
        graphqlRequests,
      });
      return built;
    };
  }, [model, requests, grpcRequests, websocketRequests, mqttRequests, graphqlRequests]);
  const content = useContentSearch(query, REQUEST_SEARCH_SOURCE, contentDocs);

  // Name and address hits first, content hits after them — each in the tree's order, so a hit that arrives adds
  // its row under the rows already shown.
  const rows = useMemo((): readonly OverviewRow[] => {
    if (model === null) return [];
    if (!narrowed) return model.level;
    const named = matchingRequests(model.requests, query, kinds).map(
      (request): OverviewRow => ({ kind: 'request', request }),
    );
    const held = contentMatches(model.requests, query, kinds, content.hits);
    return held.length === 0 ? named : [...named, ...held];
  }, [model, narrowed, query, kinds, content.hits]);

  const open = useCallback(
    (index: number): void => {
      const row = rows[index];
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
      rows,
      onOpenFolderOverview,
      onSelectRequest,
      onSelectGrpcRequest,
      onSelectWebSocketRequest,
      onSelectMqttRequest,
      onSelectGraphqlRequest,
    ],
  );

  // A search or a filter is a new list: read from its top, the cursor on no row.
  const list = useMemo(() => [uid, query, kinds] as const, [uid, query, kinds]);
  const overviewRows = useOverviewRows(rows.length, open, list);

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
      <OverviewEmpty
        description={
          kind === 'collection'
            ? t('workbench.overview.empty.requestCollectionNotFound')
            : t('workbench.overview.empty.folderNotFound')
        }
      />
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
      <OverviewEmpty
        description={
          kind === 'collection' ? t('workbench.overview.empty.noRequests') : t('workbench.overview.empty.noItems')
        }
      >
        {addButton}
      </OverviewEmpty>
    );
  }

  const total = model.requests.length;

  return (
    <div className="oh-overview" onKeyDown={overviewRows.handleKeys}>
      <div className="oh-overview-head">
        {container.description ? <p className="oh-overview-description">{container.description}</p> : null}
        <div className="oh-overview-bar">
          {total > 0 ? (
            <OverviewSearch
              value={query}
              onChange={setQuery}
              placeholder={t('workbench.overview.search.placeholder')}
              cursor={overviewRows.cursor}
            />
          ) : null}
          <OverviewCount
            shownOf={
              narrowed
                ? `${t('workbench.overview.filter.shownOf', { shown: rows.length, count: total })}${
                    content.slow ? ` ${t('workbench.overview.filter.readingSuffix')}` : ''
                  }`
                : null
            }
            onClear={clear}
          >
            {t('workbench.overview.stats.requests', { count: total })}
            {model.folderCount > 0 ? (
              <>
                {' '}
                {kind === 'collection'
                  ? t('workbench.overview.stats.foldersSuffix', { count: model.folderCount })
                  : t('workbench.overview.stats.subfoldersSuffix', { count: model.folderCount })}
              </>
            ) : null}
          </OverviewCount>
          {addButton}
        </div>
        {total > 0 ? (
          <fieldset className="oh-overview-kinds" aria-label={t('workbench.overview.filter.kinds')}>
            <OverviewChip
              pressed={kinds.size === 0}
              onPress={() => setKinds(NO_KINDS)}
              count={total}
              testId="oh-overview-kind-all"
            >
              {t('workbench.overview.filter.all')}
            </OverviewChip>
            {model.marks.map((mark) => (
              <OverviewChip
                key={mark.key}
                pressed={kinds.has(mark.key)}
                onPress={() => toggleKind(mark.key)}
                count={mark.count}
                testId={`oh-overview-kind-${mark.key}`}
              >
                <span style={{ color: markColor(mark) }}>{mark.label}</span>
              </OverviewChip>
            ))}
          </fieldset>
        ) : null}
      </div>
      <OverviewList rows={overviewRows} count={rows.length} located={narrowed} reading={content.reading}>
        {(index) => {
          const row = rows[index];
          return (
            <Row
              key={row.kind === 'folder' ? row.folder.uid : row.request.uid}
              index={index}
              row={row}
              query={query.trim()}
              located={narrowed}
              onCursor={overviewRows.cursor === index}
              folderMeta={
                row.kind === 'folder' ? t('workbench.overview.stats.requests', { count: row.folder.requestCount }) : ''
              }
            />
          );
        }}
      </OverviewList>
    </div>
  );
};

export default RequestOverview;
