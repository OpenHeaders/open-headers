/**
 * TemplateOverview — what a template collection or a template folder
 * holds, as a list: the Overview of the template container editor
 * ({@link TemplateContainerEditor}).
 *
 * At rest the list is the container's own level, in the tree's order: a
 * folder with how many templates it holds, a template with the
 * sidebar's mark (the icon its author picked), its description and the
 * code of the rule type it is for. A search or a type reaches every
 * template inside at any depth, and a row says which folder it lives in.
 *
 * A template has no state, so the list has no status line; and it is
 * made from a rule ("Save as template") and nowhere else, so the bar
 * offers no Add.
 *
 * The search answers twice, as the other families' does. A name or a
 * description's first line answers on the keystroke, from the model.
 * What a template HOLDS — the rest of its description, the actions and
 * the conditions it carries — is read off the UI thread
 * (`use-content-search`) and its hits stand after the name hits, each
 * saying where it matched in its second column.
 *
 * The list's parts are the other families' (`overview-parts`): a head
 * that stays over one scroll box that mounts the rows in view alone.
 */

import { FileTextOutlined, FolderOutlined, RightOutlined } from '@ant-design/icons';
import type { RuleCondition, RuleType, Template } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import type { SearchDocInput, SearchFirstHit } from '@openheaders/ui/shared/search';
import { findFolderByUid } from '@openheaders/ui/shared/variables';
import type React from 'react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ALL_RULE_TYPES } from '../../rule-type-menu';
import { RULE_TYPE_CODES } from '../shared/rule-codes';
import { renderTwoToneIcon } from '../shared/TwoToneIconPicker';
import { highlightLabel } from '../sidebar/search-highlight';
import {
  OverviewChip,
  OverviewCount,
  OverviewStart,
  OverviewHit,
  OverviewList,
  OverviewSearch,
  useOverviewRows,
} from './overview-parts';
import { ruleMatchText } from './rule-overview-model';
import { isWithheldRuleField } from './rule-search-docs';
import {
  buildTemplateOverviewModel,
  contentMatches,
  matchingTemplates,
  type TemplateOverviewRow,
} from './template-overview-model';
import { TEMPLATE_SEARCH_SOURCE, type TemplateSearchDoc, templateDocInputs } from './template-search-docs';
import { templateFieldLabelKey } from './template-search-labels';
import { useContentSearch } from './use-content-search';
import { useMatchWords } from './use-match-words';

export interface TemplateOverviewProps {
  kind: 'collection' | 'folder';
  /** The template collection's uid or the template folder's, per `kind`. */
  uid: string;
  onSelectTemplate: (uid: string) => void;
  onOpenFolderOverview: (uid: string, name: string) => void;
}

const TYPE_ORDER: readonly RuleType[] = ALL_RULE_TYPES.map((each) => each.key);

interface HitProps {
  hit: SearchFirstHit;
  ruleType: RuleType;
  query: string;
}

/**
 * Where a template says the query: its description, its conditions or
 * the field of the actions it carries, then the line (`OverviewHit`). A
 * password is named, never printed in a list.
 */
const Hit: React.FC<HitProps> = ({ hit, ruleType, query }) => {
  const t = useT();
  const fieldKey = templateFieldLabelKey(ruleType, hit.section);
  const field = fieldKey === null ? null : t(fieldKey);
  if (isWithheldRuleField(hit.section)) return <OverviewHit field={field} hit={hit} query={query} named="" />;
  return <OverviewHit field={field} hit={hit} query={query} />;
};

interface RowProps {
  index: number;
  row: TemplateOverviewRow;
  /** What the search lights in the name and the description. */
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
  const { template } = row;
  return (
    <div
      role="option"
      id={`oh-overview-row-${index}`}
      aria-selected={onCursor}
      data-row={index}
      className="oh-overview-row oh-overview-row--template"
    >
      <span className="oh-overview-mark">{renderTwoToneIcon(template.icon) || <FileTextOutlined />}</span>
      <span className="oh-overview-name">{highlightLabel(template.name, query)}</span>
      {row.kind === 'hit' ? (
        <Hit hit={row.hit} ruleType={template.ruleType} query={query} />
      ) : (
        <span className="oh-overview-note">{highlightLabel(template.description, query)}</span>
      )}
      <span className="oh-overview-meta">
        {located && template.folders.length > 0 ? (
          <>
            <FolderOutlined />
            <span className="oh-overview-crumb">{template.folders.join(' / ')}</span>
          </>
        ) : null}
        <span className="oh-overview-code">{RULE_TYPE_CODES[template.ruleType]}</span>
      </span>
    </div>
  );
});

const NO_TYPES: ReadonlySet<RuleType> = new Set();

const TemplateOverview: React.FC<TemplateOverviewProps> = ({ kind, uid, onSelectTemplate, onOpenFolderOverview }) => {
  const t = useT();
  const { templates, templateCollectionTrees } = useRules();

  // The container: its children, and — a collection's alone — its description.
  const container = useMemo(() => {
    if (kind === 'collection') {
      const collection = templateCollectionTrees.find((each) => each.uid === uid);
      return collection === undefined ? null : { nodes: collection.tree, description: collection.description ?? null };
    }
    const found = findFolderByUid(uid, { ruleTrees: [], requestTrees: [], templateTrees: templateCollectionTrees });
    return found === null ? null : { nodes: found.folder.children, description: null };
  }, [kind, uid, templateCollectionTrees]);

  // A template by its uid — the tree carries a template's name, type and icon alone.
  const templatesByUid = useMemo(() => {
    const byUid = new Map<string, Template>();
    for (const each of templates) byUid.set(each.uid, each);
    return byUid;
  }, [templates]);

  const model = useMemo(
    () =>
      container === null
        ? null
        : buildTemplateOverviewModel(container.nodes, {
            descriptionOf: (each) => templatesByUid.get(each)?.description ?? '',
            typeOrder: TYPE_ORDER,
          }),
    [container, templatesByUid],
  );

  const [query, setQuery] = useState('');
  const [types, setTypes] = useState<ReadonlySet<RuleType>>(NO_TYPES);
  const narrowed = query.trim() !== '' || types.size > 0;

  // What each template holds, as documents — built when a content search first asks, once per change of the data.
  const matchWords = useMatchWords();
  const contentDocs = useMemo(() => {
    let built: readonly SearchDocInput<TemplateSearchDoc>[] | null = null;
    const matchOf = (conditions: readonly RuleCondition[]): string => ruleMatchText(conditions, matchWords);
    return (): readonly SearchDocInput<TemplateSearchDoc>[] => {
      built ??= templateDocInputs(model === null ? [] : model.templates, (each) => templatesByUid.get(each), matchOf);
      return built;
    };
  }, [model, templatesByUid, matchWords]);
  const content = useContentSearch(query, TEMPLATE_SEARCH_SOURCE, contentDocs);

  // Name and description hits first, content hits after them — each in the tree's order, so a hit that arrives adds
  // its row under the rows already shown.
  const rows = useMemo((): readonly TemplateOverviewRow[] => {
    if (model === null) return [];
    if (!narrowed) return model.level;
    const named = matchingTemplates(model.templates, query, types).map(
      (template): TemplateOverviewRow => ({ kind: 'template', template }),
    );
    const held = contentMatches(model.templates, query, types, content.hits);
    return held.length === 0 ? named : [...named, ...held];
  }, [model, narrowed, query, types, content.hits]);

  const open = useCallback(
    (index: number): void => {
      const row = rows[index];
      if (row === undefined) return;
      if (row.kind === 'folder') onOpenFolderOverview(row.folder.uid, row.folder.name);
      else onSelectTemplate(row.template.uid);
    },
    [rows, onOpenFolderOverview, onSelectTemplate],
  );

  // A search or a filter is a new list: read from its top, the cursor on no row.
  const list = useMemo(() => [uid, query, types] as const, [uid, query, types]);
  const overviewRows = useOverviewRows(rows.length, open, list);

  const toggleType = (type: RuleType): void =>
    setTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });

  const clear = (): void => {
    setQuery('');
    setTypes(NO_TYPES);
  };

  // A type no template is of any more leaves the filter with it.
  useEffect(() => {
    if (model === null || types.size === 0) return;
    const held = new Set(model.types.map((each) => each.type));
    if ([...types].every((each) => held.has(each))) return;
    setTypes(new Set([...types].filter((each) => held.has(each))));
  }, [model, types]);

  if (container === null || model === null) {
    return (
      <OverviewStart
        title={
          kind === 'collection'
            ? t('workbench.overview.empty.templateCollectionNotFound')
            : t('workbench.overview.empty.folderNotFound')
        }
      />
    );
  }

  // Nothing here yet: say where a template comes from, in the sidebar's words — there is no Add to offer.
  if (model.level.length === 0) {
    return kind === 'collection' ? (
      <OverviewStart
        title={t('workbench.sidebar.placeholder.templatesEmptyTitle')}
        sentence={t('workbench.sidebar.placeholder.templatesEmptyMessage')}
      />
    ) : (
      <OverviewStart
        title={t('workbench.sidebar.placeholder.folderEmptyTitle')}
        sentence={t('workbench.sidebar.placeholder.templateFolderEmptyMessage')}
      />
    );
  }

  const total = model.templates.length;

  return (
    <div className="oh-overview oh-overview--templates" onKeyDown={overviewRows.handleKeys}>
      <div className="oh-overview-head">
        {container.description ? <p className="oh-overview-description">{container.description}</p> : null}
        <div className="oh-overview-bar">
          {total > 0 ? (
            <OverviewSearch
              value={query}
              onChange={setQuery}
              placeholder={t('workbench.overview.search.placeholderTemplates')}
              cursor={overviewRows.cursor}
            />
          ) : null}
          <OverviewCount
            shownOf={
              narrowed
                ? `${t('workbench.overview.filter.shownOfTemplates', { shown: rows.length, count: total })}${
                    content.slow ? ` ${t('workbench.overview.filter.readingSuffix')}` : ''
                  }`
                : null
            }
            onClear={clear}
          >
            {t('workbench.overview.stats.templates', { count: total })}
            {model.folderCount > 0 ? (
              <>
                {' '}
                {kind === 'collection'
                  ? t('workbench.overview.stats.foldersSuffix', { count: model.folderCount })
                  : t('workbench.overview.stats.subfoldersSuffix', { count: model.folderCount })}
              </>
            ) : null}
          </OverviewCount>
        </div>
        {total > 0 ? (
          <fieldset className="oh-overview-kinds" aria-label={t('workbench.overview.filter.types')}>
            <OverviewChip
              pressed={types.size === 0}
              onPress={() => setTypes(NO_TYPES)}
              count={total}
              testId="oh-overview-kind-all"
            >
              {t('workbench.overview.filter.all')}
            </OverviewChip>
            {model.types.map(({ type, count }) => (
              <OverviewChip
                key={type}
                pressed={types.has(type)}
                onPress={() => toggleType(type)}
                count={count}
                testId={`oh-overview-type-${type}`}
              >
                <span>{RULE_TYPE_CODES[type]}</span>
              </OverviewChip>
            ))}
          </fieldset>
        ) : null}
      </div>
      <OverviewList rows={overviewRows} count={rows.length} located={narrowed} reading={content.reading}>
        {(index) => {
          const row = rows[index];
          const folderMeta =
            row.kind === 'folder' ? t('workbench.overview.stats.templates', { count: row.folder.templateCount }) : '';
          return (
            <Row
              key={row.kind === 'folder' ? row.folder.uid : row.template.uid}
              index={index}
              row={row}
              query={query.trim()}
              located={narrowed}
              onCursor={overviewRows.cursor === index}
              folderMeta={folderMeta}
            />
          );
        }}
      </OverviewList>
    </div>
  );
};

export default TemplateOverview;
