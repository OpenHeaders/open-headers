import { useT } from '@openheaders/ui/context/LocaleContext';
import { createPanelHeaderWiring, PanelHeader } from '@openheaders/ui/shared/dock-layout';
import { InfoTrigger } from '@openheaders/ui/shared/info-popover';
import { type ReactNode, useMemo } from 'react';
import type { FilterConfig } from '../../data/filter-engine';
import { FilterInput } from '../FilterInput';
import { PlaneCollapseCaret } from '../PlaneCollapseCaret';
import { ResourceFilter } from '../ResourceFilter';
import { getResourceFilterInfo, getSortInfo } from './filter-strip-info';

interface NetworkPanelHeaderProps {
  urlFilter: string;
  onUrlFilterChange: (v: string) => void;
  filterConfig: FilterConfig;
  onFilterConfigChange: (cfg: FilterConfig) => void;
  filterError: boolean;
  filter: ReadonlySet<string>;
  onFilterChange: (next: Set<string>) => void;
  showFilter: boolean;
  onHide: () => void;
  /** Stacked-plane posture (Traffic Monitor): leading caret collapses
   *  the plane to its strip row; the host CSS drops the − cluster. */
  collapseToggle?: () => void;
  viewMenu: ReactNode;
  sortMenu: ReactNode;
}

export function NetworkPanelHeader({
  urlFilter,
  onUrlFilterChange,
  filterConfig,
  onFilterConfigChange,
  filterError,
  filter,
  onFilterChange,
  showFilter,
  onHide,
  collapseToggle,
  viewMenu,
  sortMenu,
}: NetworkPanelHeaderProps) {
  const t = useT();
  const headerWiring = useMemo(() => createPanelHeaderWiring({ onHide }), [onHide]);
  if (!showFilter) {
    return (
      <PanelHeader
        wiring={headerWiring}
        title={
          collapseToggle !== undefined ? (
            <PlaneCollapseCaret label={t('panel.toolWindows.network')} onCollapse={collapseToggle} />
          ) : (
            <strong>{t('panel.toolWindows.network')}</strong>
          )
        }
      />
    );
  }

  return (
    <PanelHeader
      wiring={headerWiring}
      title={
        <div className="dt-header-filter-row">
          {collapseToggle !== undefined ? (
            <PlaneCollapseCaret label={t('panel.toolWindows.network')} onCollapse={collapseToggle} />
          ) : (
            <strong className="dt-header-panel-name">{t('panel.toolWindows.network')}</strong>
          )}
          <div className="dt-filter-separator" />
          <FilterInput
            value={urlFilter}
            onChange={onUrlFilterChange}
            config={filterConfig}
            onConfigChange={onFilterConfigChange}
            hasError={filterError}
            placeholder={t('panel.filter.placeholder')}
            syntaxNote={t('panel.network.filterInfo.properties')}
          />
          <div className="dt-filter-separator" />
          <span className="dt-debug-control">
            <ResourceFilter value={filter} onChange={onFilterChange} compact />
            <InfoTrigger
              content={getResourceFilterInfo(t)}
              className="dt-header-info-trigger dt-debug-info-trigger"
              ariaLabel={t('panel.network.aboutTypeFilters')}
            />
          </span>
          <div className="dt-filter-separator" />
          <span className="dt-debug-control">
            {sortMenu}
            <InfoTrigger
              content={getSortInfo(t)}
              className="dt-header-info-trigger dt-debug-info-trigger"
              ariaLabel={t('panel.network.aboutSorting')}
            />
          </span>
          <div className="dt-filter-separator" />
          {viewMenu}
        </div>
      }
    />
  );
}
