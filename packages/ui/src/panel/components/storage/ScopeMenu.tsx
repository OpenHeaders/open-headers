/**
 * A Storage section's scope control — which of the page's places are
 * listed: the hosts of the Cookies section, the stores of the others. A
 * checkbox menu in the toolbar menus' own idiom: "All" on top, then the
 * places by their relation to the page, each with the number of rows it
 * holds. The trigger reads the choice itself, drawn as the toolbar's
 * own menus are: all of them by name, one by its own name, several as
 * the places' noun with their number in the trigger's badge. The menu
 * hangs over the table and reads at its rows' text size.
 * Presentational: a scope hook owns the roster and the choice.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Fragment, type ReactNode } from 'react';
import {
  isScopeSelected,
  offeredScopes,
  type ScopeEntry,
  type ScopeRelation,
  type ScopeSelection,
  selectedScopes,
} from '../../data/scope-selection';
import { ToolbarMenuPopover } from '../ToolbarMenuPopover';

/** The menu's own words — what its places are called. */
export interface ScopeMenuLabels {
  title: string;
  all: string;
  /** The places' noun — the trigger's word when several are listed,
   *  their number beside it in the badge. */
  some: string;
}

interface ScopeMenuProps<T extends ScopeEntry> {
  roster: readonly T[];
  selection: ScopeSelection;
  /** How much each place holds — its rows, unless the section counts
   *  another thing; a place is absent until it is read. */
  counts: ReadonlyMap<string, number>;
  /** How a count reads, when it is not a number of rows. */
  formatCount?: (count: number) => string;
  labels: ScopeMenuLabels;
  onToggle: (key: string) => void;
  onToggleAll: () => void;
  /** A mark beside a place's name. */
  renderTag?: (entry: T) => ReactNode;
}

const GROUPS: ReadonlyArray<{ relation: ScopeRelation; labelKey: MessageKey }> = [
  { relation: 'page', labelKey: 'panel.storage.scope.page' },
  { relation: 'frame', labelKey: 'panel.storage.scope.frames' },
  { relation: 'site', labelKey: 'panel.storage.scope.site' },
  { relation: 'other', labelKey: 'panel.storage.scope.other' },
];

export function ScopeMenu<T extends ScopeEntry>({
  roster,
  selection,
  counts,
  formatCount,
  labels,
  onToggle,
  onToggleAll,
  renderTag,
}: ScopeMenuProps<T>) {
  const t = useT();
  const selected = selectedScopes(roster, selection);
  const several = selection.kind === 'only' && selected.length !== 1;
  const label = selection.kind === 'all' ? labels.all : several ? labels.some : selected[0].label;
  const offered = offeredScopes(roster, selection, counts);
  const countText = (key: string): string => {
    const count = counts.get(key);
    return count === undefined ? '' : formatCount ? formatCount(count) : String(count);
  };

  return (
    <ToolbarMenuPopover
      label={label}
      activeCount={several ? selected.length : 0}
      active={selection.kind === 'only'}
      title={labels.title}
      placement="bottomLeft"
      rootClassName="dt-scope-popover"
      menuClassName="dt-scope-menu"
    >
      <label className="dt-morefilters-item">
        <input type="checkbox" checked={selection.kind === 'all'} onChange={onToggleAll} />
        {labels.all}
      </label>
      {GROUPS.map(({ relation, labelKey }) => {
        const entries = offered.filter((entry) => entry.relation === relation);
        if (entries.length === 0) return null;
        return (
          <Fragment key={relation}>
            <div className="dt-morefilters-divider" />
            <div className="dt-scope-menu-group">{t(labelKey)}</div>
            {entries.map((entry) => (
              <label key={entry.key} className="dt-morefilters-item">
                <input
                  type="checkbox"
                  checked={isScopeSelected(selection, entry.key)}
                  onChange={() => onToggle(entry.key)}
                />
                <span className="dt-scope-menu-name">{entry.label}</span>
                {renderTag?.(entry)}
                <span className="dt-scope-menu-count">{countText(entry.key)}</span>
              </label>
            ))}
          </Fragment>
        );
      })}
    </ToolbarMenuPopover>
  );
}
