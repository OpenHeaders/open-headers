/**
 * RuleOverview — what a rule collection or a rule folder holds, as a
 * list: the Overview of the rule container editor
 * ({@link RuleContainerEditor}), the section a container of Browser
 * Interceptor rules opens on.
 *
 * At rest the list is the container's own level, in the tree's order: a
 * folder with how many rules it holds, a rule with the sidebar's mark,
 * its match and — when it does not run — the sidebar's word for why. A
 * search, a status or a type reaches every rule inside at any depth,
 * and a row says which folder it lives in.
 *
 * A rule's state is the EFFECTIVE one (`rule-overview-model`): a pause
 * on the container, or on a folder between it and the rule, is the
 * rule's. The pause itself is set from the editor's header.
 *
 * The search answers twice, as the request Overview's does. A name or a
 * match answers on the keystroke, from the model. What a rule HOLDS —
 * its action — is read off the UI thread (`use-content-search`) and its
 * hits stand after the name hits, each saying where it matched in its
 * second column: the field of the editor's Actions, then the line.
 *
 * The list's parts are the request Overview's (`overview-parts`): a head
 * that stays over one scroll box that mounts the rows in view alone.
 *
 * A container that holds nothing has no list and no head: it says so and
 * offers what the person may put in it — a rule of a picked type, a
 * folder — in the rows of the editor's landing (`ActionRow`).
 */

import { FolderOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons';
import type { Rule } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { RequestRulesIcon } from '@openheaders/ui/shared/icons';
import type { SearchDocInput, SearchFirstHit } from '@openheaders/ui/shared/search';
import { findFolderByUid } from '@openheaders/ui/shared/variables';
import { Button, Dropdown } from 'antd';
import type React from 'react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ALL_RULE_TYPES, buildRuleTypeMenuItems } from '../../rule-type-menu';
import { RULE_TYPE_CODES } from '../shared/rule-codes';
import { buildRuleIcon, RULE_ICON_COLORS } from '../shared/rule-icon';
import { highlightLabel } from '../sidebar/search-highlight';
import {
  OverviewChip,
  OverviewCount,
  OverviewHit,
  OverviewList,
  OverviewSearch,
  OverviewStart,
  useOverviewRows,
} from './overview-parts';
import { OverviewAdds } from './OverviewAdds';
import {
  buildRuleOverviewModel,
  contentMatches,
  matchingRules,
  type RuleOverviewRow,
  type RuleOverviewState,
  ruleMatchText,
} from './rule-overview-model';
import { isWithheldRuleField, RULE_SEARCH_SOURCE, type RuleSearchDoc, ruleDocInputs } from './rule-search-docs';
import { ruleFieldLabelKey } from './rule-search-labels';
import { useContentSearch } from './use-content-search';
import { useMatchWords } from './use-match-words';

type CreateContext = { collectionId: string; folderPath?: string };

export interface RuleOverviewProps {
  kind: 'collection' | 'folder';
  /** The rule collection's uid or the rule folder's, per `kind`. */
  uid: string;
  /** Rules naming a variable that resolves to nothing — the shell's set, the sidebar's too. */
  unresolvableRuleUids: ReadonlySet<string>;
  onSelectRule: (uid: string) => void;
  /** Handed in where a rule may be made here; without it the bar draws no Add Rule. */
  onCreateRule?: (type: string, context: CreateContext) => void;
  /** Whether a folder may be made here: a container that holds nothing offers one. */
  mayAddFolder?: boolean;
  /** A folder's own tab; `autoRename` for one just made, whose name is still to be given. */
  onOpenFolderOverview: (uid: string, name: string, autoRename?: boolean) => void;
}

const TYPE_ORDER: readonly string[] = ALL_RULE_TYPES.map((each) => each.key);

/** The sidebar's words for a rule that does not run; the list's own for one that does. */
const STATE_KEYS: Readonly<Record<RuleOverviewState, MessageKey>> = {
  active: 'workbench.overview.state.active',
  paused: 'workbench.sidebar.badge.paused',
  draft: 'workbench.sidebar.badge.draft',
  unresolved: 'workbench.sidebar.badge.unresolved',
  off: 'workbench.sidebar.badge.off',
};

/** A state's word in the colour its rule's mark wears — unresolved in the sidebar's red. */
const STATE_COLORS: Readonly<Record<RuleOverviewState, string>> = {
  active: RULE_ICON_COLORS.active,
  paused: RULE_ICON_COLORS.paused,
  draft: RULE_ICON_COLORS.idle,
  unresolved: 'var(--ant-color-error, #ff4d4f)',
  off: RULE_ICON_COLORS.idle,
};

/** The mark's column in a rule list: the sidebar's code, read from its first letter. */
const RULE_MARK_CLASS = 'oh-overview-mark oh-overview-mark--rule';

const typeCode = (type: string): string => (RULE_TYPE_CODES as Readonly<Record<string, string>>)[type] ?? type;

interface HitProps {
  hit: SearchFirstHit;
  ruleType: string;
  query: string;
}

/**
 * Where a rule's action says the query: the editor's label for the
 * field, then its line (`OverviewHit`). A password is named, never
 * printed in a list.
 */
const Hit: React.FC<HitProps> = ({ hit, ruleType, query }) => {
  const t = useT();
  const fieldKey = ruleFieldLabelKey(ruleType, hit.section);
  const field = fieldKey === null ? null : t(fieldKey);
  if (isWithheldRuleField(hit.section)) return <OverviewHit field={field} hit={hit} query={query} named="" />;
  return <OverviewHit field={field} hit={hit} query={query} />;
};

interface RowProps {
  index: number;
  row: RuleOverviewRow;
  /** What the search lights in the name and the match. */
  query: string;
  /** The row says which folder it lives in — a search's or a filter's row. */
  located: boolean;
  onCursor: boolean;
  /** A folder's count, or a rule's state when it does not run — already in words. */
  word: string;
  /** "paused", for a folder that is. */
  pausedWord: string;
}

const Row = memo(function Row({ index, row, query, located, onCursor, word, pausedWord }: RowProps) {
  if (row.kind === 'folder') {
    const { folder } = row;
    return (
      <div
        role="option"
        id={`oh-overview-row-${index}`}
        aria-selected={onCursor}
        data-row={index}
        className="oh-overview-row oh-overview-row--folder"
      >
        <span className={folder.paused ? `${RULE_MARK_CLASS} is-paused` : RULE_MARK_CLASS}>
          <FolderOutlined />
        </span>
        <span className="oh-overview-name">{folder.name}</span>
        <span />
        <span className="oh-overview-meta">
          {folder.paused ? (
            <span className="oh-overview-state" style={{ color: STATE_COLORS.paused }}>
              {pausedWord}
            </span>
          ) : null}
          {word}
          <RightOutlined />
        </span>
      </div>
    );
  }
  const { rule } = row;
  return (
    <div
      role="option"
      id={`oh-overview-row-${index}`}
      aria-selected={onCursor}
      data-row={index}
      data-state={rule.state}
      className="oh-overview-row oh-overview-row--rule"
    >
      <span className={RULE_MARK_CLASS}>
        {buildRuleIcon({
          ruleType: rule.ruleType,
          isActive: rule.state === 'active',
          paused: rule.state === 'paused',
          direction: rule.direction,
        })}
      </span>
      <span className="oh-overview-name">{highlightLabel(rule.name, query)}</span>
      {row.kind === 'hit' ? (
        <Hit hit={row.hit} ruleType={rule.ruleType} query={query} />
      ) : (
        <span className="oh-overview-address">{highlightLabel(rule.match, query)}</span>
      )}
      <span className="oh-overview-meta">
        {located && rule.folders.length > 0 ? (
          <>
            <FolderOutlined />
            <span className="oh-overview-crumb">{rule.folders.join(' / ')}</span>
          </>
        ) : null}
        {word !== '' ? (
          <span className="oh-overview-state" style={{ color: STATE_COLORS[rule.state] }}>
            {word}
          </span>
        ) : null}
      </span>
    </div>
  );
});

const NO_TYPES: ReadonlySet<string> = new Set();
const NO_STATES: ReadonlySet<RuleOverviewState> = new Set();

function toggled<T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

const RuleOverview: React.FC<RuleOverviewProps> = ({
  kind,
  uid,
  unresolvableRuleUids,
  onSelectRule,
  onCreateRule,
  mayAddFolder = false,
  onOpenFolderOverview,
}) => {
  const t = useT();
  const { rules, localCollectionTrees, pausedUids, createLocalFolder } = useRules();

  // The container: its path and children, where a new rule lands, and — a collection's alone — its description.
  const container = useMemo(() => {
    if (kind === 'collection') {
      const collection = localCollectionTrees.find((each) => each.uid === uid);
      if (collection === undefined) return null;
      const create: CreateContext = { collectionId: collection.uid };
      return { path: collection.path, nodes: collection.tree, create, description: collection.description ?? null };
    }
    const found = findFolderByUid(uid, { ruleTrees: localCollectionTrees, requestTrees: [], templateTrees: [] });
    if (found === null) return null;
    const create: CreateContext = { collectionId: found.collectionUid, folderPath: found.folder.path };
    return { path: found.folder.path, nodes: found.folder.children, create, description: null };
  }, [kind, uid, localCollectionTrees]);

  // A rule by its uid — the tree carries a rule's name, type and switch, never its conditions.
  const rulesByUid = useMemo(() => {
    const byUid = new Map<string, Rule>();
    for (const each of rules) byUid.set(each.uid, each);
    return byUid;
  }, [rules]);

  const matchWords = useMatchWords();

  const model = useMemo(
    () =>
      container === null
        ? null
        : buildRuleOverviewModel(container.nodes, {
            ruleOf: (each) => rulesByUid.get(each),
            pausedUids,
            unresolvableUids: unresolvableRuleUids,
            matchOf: (rule) => ruleMatchText(rule.conditions, matchWords),
            typeOrder: TYPE_ORDER,
          }),
    [container, rulesByUid, pausedUids, unresolvableRuleUids, matchWords],
  );

  const stateWords = useMemo(
    (): Readonly<Record<RuleOverviewState, string>> => ({
      active: t(STATE_KEYS.active),
      paused: t(STATE_KEYS.paused),
      draft: t(STATE_KEYS.draft),
      unresolved: t(STATE_KEYS.unresolved),
      off: t(STATE_KEYS.off),
    }),
    [t],
  );

  const [query, setQuery] = useState('');
  const [types, setTypes] = useState<ReadonlySet<string>>(NO_TYPES);
  const [states, setStates] = useState<ReadonlySet<RuleOverviewState>>(NO_STATES);
  const narrowed = query.trim() !== '' || types.size > 0 || states.size > 0;

  // What each rule holds, as documents — built when a content search first asks, once per change of the data.
  const contentDocs = useMemo(() => {
    let built: readonly SearchDocInput<RuleSearchDoc>[] | null = null;
    return (): readonly SearchDocInput<RuleSearchDoc>[] => {
      built ??= ruleDocInputs(model === null ? [] : model.rules, (each) => rulesByUid.get(each));
      return built;
    };
  }, [model, rulesByUid]);
  const content = useContentSearch(query, RULE_SEARCH_SOURCE, contentDocs);

  // Name and match hits first, content hits after them — each in the tree's order, so a hit that arrives adds its
  // row under the rows already shown.
  const rows = useMemo((): readonly RuleOverviewRow[] => {
    if (model === null) return [];
    if (!narrowed) return model.level;
    const named = matchingRules(model.rules, query, types, states).map(
      (rule): RuleOverviewRow => ({ kind: 'rule', rule }),
    );
    const held = contentMatches(model.rules, query, types, states, content.hits);
    return held.length === 0 ? named : [...named, ...held];
  }, [model, narrowed, query, types, states, content.hits]);

  const open = useCallback(
    (index: number): void => {
      const row = rows[index];
      if (row === undefined) return;
      if (row.kind === 'folder') onOpenFolderOverview(row.folder.uid, row.folder.name);
      else onSelectRule(row.rule.uid);
    },
    [rows, onOpenFolderOverview, onSelectRule],
  );

  // A search or a filter is a new list: read from its top, the cursor on no row.
  const list = useMemo(() => [uid, query, types, states] as const, [uid, query, types, states]);
  const overviewRows = useOverviewRows(rows.length, open, list);

  const clear = (): void => {
    setQuery('');
    setTypes(NO_TYPES);
    setStates(NO_STATES);
  };

  // A type or a state no rule is of any more leaves the filter with it.
  useEffect(() => {
    if (model === null) return;
    const heldTypes = new Set(model.types.map((each) => each.type));
    if ([...types].some((each) => !heldTypes.has(each))) {
      setTypes(new Set([...types].filter((each) => heldTypes.has(each))));
    }
    const heldStates = new Set(model.states.map((each) => each.state));
    if ([...states].some((each) => !heldStates.has(each))) {
      setStates(new Set([...states].filter((each) => heldStates.has(each))));
    }
  }, [model, types, states]);

  const addMenuItems = useMemo(
    () =>
      container === null || onCreateRule === undefined
        ? []
        : buildRuleTypeMenuItems((type) => onCreateRule(type, container.create), t),
    [container, onCreateRule, t],
  );

  if (container === null || model === null) {
    return (
      <OverviewStart
        title={
          kind === 'collection'
            ? t('workbench.overview.empty.collectionNotFound')
            : t('workbench.overview.empty.folderNotFound')
        }
      />
    );
  }

  // Nothing here yet: the ways to begin, each only where the person may take it.
  if (model.level.length === 0) {
    const inCollection = kind === 'collection';
    const addFolder = (): void => {
      void createLocalFolder(t('workbench.sidebar.defaults.newFolder'), container.path).then((folder) => {
        if (folder) onOpenFolderOverview(folder.uid, folder.name, true);
      });
    };
    return (
      <OverviewAdds
        title={t(
          inCollection
            ? 'workbench.sidebar.placeholder.collectionEmptyTitle'
            : 'workbench.sidebar.placeholder.folderEmptyTitle',
        )}
        add={
          onCreateRule === undefined
            ? undefined
            : {
                icon: <RequestRulesIcon />,
                label: t('workbench.sidebar.placeholder.addRule'),
                description: t('workbench.shell.empty.createRuleDesc'),
                menuItems: addMenuItems,
              }
        }
        folder={
          mayAddFolder
            ? {
                description: t(
                  inCollection
                    ? 'workbench.overview.start.ruleFolderInCollection'
                    : 'workbench.overview.start.ruleFolderInFolder',
                ),
                onAdd: addFolder,
              }
            : undefined
        }
      />
    );
  }

  const total = model.rules.length;
  const addButton =
    onCreateRule === undefined ? null : (
      <Dropdown menu={{ items: addMenuItems }} trigger={['click']}>
        <Button size="small" icon={<PlusOutlined />}>
          {t('workbench.overview.action.addRule')}
        </Button>
      </Dropdown>
    );

  return (
    <div className="oh-overview" onKeyDown={overviewRows.handleKeys}>
      <div className="oh-overview-head">
        {container.description ? <p className="oh-overview-description">{container.description}</p> : null}
        <div className="oh-overview-bar">
          {total > 0 ? (
            <OverviewSearch
              value={query}
              onChange={setQuery}
              placeholder={t('workbench.overview.search.placeholderRules')}
              cursor={overviewRows.cursor}
            />
          ) : null}
          <OverviewCount
            shownOf={
              narrowed
                ? `${t('workbench.overview.filter.shownOfRules', { shown: rows.length, count: total })}${
                    content.slow ? ` ${t('workbench.overview.filter.readingSuffix')}` : ''
                  }`
                : null
            }
            onClear={clear}
          >
            {t('workbench.overview.stats.rules', { count: total })}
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
          <>
            <fieldset className="oh-overview-kinds" aria-label={t('workbench.overview.filter.states')}>
              <OverviewChip
                pressed={types.size === 0 && states.size === 0}
                onPress={() => {
                  setTypes(NO_TYPES);
                  setStates(NO_STATES);
                }}
                count={total}
                testId="oh-overview-kind-all"
              >
                {t('workbench.overview.filter.all')}
              </OverviewChip>
              {model.states.map(({ state, count }) => (
                <OverviewChip
                  key={state}
                  pressed={states.has(state)}
                  onPress={() => setStates((prev) => toggled(prev, state))}
                  count={count}
                  testId={`oh-overview-state-${state}`}
                >
                  <span className="oh-overview-state" style={{ color: STATE_COLORS[state] }}>
                    {stateWords[state]}
                  </span>
                </OverviewChip>
              ))}
            </fieldset>
            <fieldset className="oh-overview-kinds" aria-label={t('workbench.overview.filter.types')}>
              {model.types.map(({ type, count }) => (
                <OverviewChip
                  key={type}
                  pressed={types.has(type)}
                  onPress={() => setTypes((prev) => toggled(prev, type))}
                  count={count}
                  testId={`oh-overview-type-${type}`}
                >
                  <span>{typeCode(type)}</span>
                </OverviewChip>
              ))}
            </fieldset>
          </>
        ) : null}
      </div>
      <OverviewList rows={overviewRows} count={rows.length} located={narrowed} reading={content.reading}>
        {(index) => {
          const row = rows[index];
          const word =
            row.kind === 'folder'
              ? t('workbench.overview.stats.rules', { count: row.folder.ruleCount })
              : row.rule.state === 'active'
                ? ''
                : stateWords[row.rule.state];
          return (
            <Row
              key={row.kind === 'folder' ? row.folder.uid : row.rule.uid}
              index={index}
              row={row}
              query={query.trim()}
              located={narrowed}
              onCursor={overviewRows.cursor === index}
              word={word}
              pausedWord={stateWords.paused}
            />
          );
        }}
      </OverviewList>
    </div>
  );
};

export default RuleOverview;
