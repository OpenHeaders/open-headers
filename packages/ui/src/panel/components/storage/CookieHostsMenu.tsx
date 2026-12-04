/**
 * The Cookies section's scope control — which of the page's hosts are
 * listed. A checkbox menu in the toolbar menus' own idiom: "All hosts"
 * on top, then the hosts by their relation to the page, each with the
 * number of cookies its jar holds. The trigger reads the choice itself.
 * Presentational: the scope hook owns the roster and the choice.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Fragment } from 'react';
import {
  type CookieHostSelection,
  isCookieHostSelected,
  offeredCookieHosts,
  selectedCookieHosts,
} from '../../data/cookies/cookie-host-selection';
import type { CookieHost, CookieHostRelation } from '../../data/cookies/cookie-hosts';
import { ToolbarMenuPopover } from '../ToolbarMenuPopover';

interface CookieHostsMenuProps {
  roster: readonly CookieHost[];
  selection: CookieHostSelection;
  counts: ReadonlyMap<string, number>;
  onToggleHost: (host: string) => void;
  onToggleAll: () => void;
}

const GROUPS: ReadonlyArray<{ relation: CookieHostRelation; labelKey: MessageKey }> = [
  { relation: 'page', labelKey: 'panel.storage.cookies.hosts.page' },
  { relation: 'frame', labelKey: 'panel.storage.cookies.hosts.frames' },
  { relation: 'site', labelKey: 'panel.storage.cookies.hosts.site' },
  { relation: 'other', labelKey: 'panel.storage.cookies.hosts.other' },
];

export function CookieHostsMenu({ roster, selection, counts, onToggleHost, onToggleAll }: CookieHostsMenuProps) {
  const t = useT();
  const selected = selectedCookieHosts(roster, selection);
  const label =
    selection.kind === 'all'
      ? t('panel.storage.cookies.hosts.all')
      : selected.length === 1
        ? selected[0].host
        : t('panel.storage.cookies.hosts.some', { count: selected.length });
  const offered = offeredCookieHosts(roster, selection, counts);

  return (
    <ToolbarMenuPopover
      label={label}
      activeCount={0}
      active={selection.kind === 'only'}
      title={t('panel.storage.cookies.hosts.title')}
      placement="bottomLeft"
      menuClassName="dt-cookie-hosts-menu"
    >
      <label className="dt-morefilters-item">
        <input type="checkbox" checked={selection.kind === 'all'} onChange={onToggleAll} />
        {t('panel.storage.cookies.hosts.all')}
      </label>
      {GROUPS.map(({ relation, labelKey }) => {
        const hosts = offered.filter((entry) => entry.relation === relation);
        if (hosts.length === 0) return null;
        return (
          <Fragment key={relation}>
            <div className="dt-morefilters-divider" />
            <div className="dt-cookie-hosts-group">{t(labelKey)}</div>
            {hosts.map((entry) => (
              <label key={entry.host} className="dt-morefilters-item">
                <input
                  type="checkbox"
                  checked={isCookieHostSelected(selection, entry.host)}
                  onChange={() => onToggleHost(entry.host)}
                />
                <span className="dt-cookie-hosts-name">{entry.host}</span>
                <span className="dt-cookie-hosts-count">{counts.get(entry.host) ?? ''}</span>
              </label>
            ))}
          </Fragment>
        );
      })}
    </ToolbarMenuPopover>
  );
}
