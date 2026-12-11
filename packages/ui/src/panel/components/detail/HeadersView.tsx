/**
 * HeadersView — the Headers section of the inspector. Composes the
 * filter toolbar, General/Response/Request sections, insight cards,
 * and the rule-creation CTAs. The view is intentionally rule-creation-
 * shaped, not just an inspection list — every row is a candidate for
 * "make a rule for this". Who may not make a rule gets the inspection
 * list alone: the rule CTAs are not drawn, and the cards and sections
 * are handed no handler to draw theirs with.
 *
 * Section / row machinery lives in:
 *   - headers/HeaderSection       (per-direction list, filtering, sort, group)
 *   - headers/HeaderRow           (a single attributed row + drift detection)
 *   - headers/HeadersMenus        (More filters / View dropdowns)
 *   - headers/GeneralRow          (URL/Method/Status/… rows + info popovers)
 *   - headers/InsightCard         (actionable callout above the lists)
 *   - headers/value-chips         (Set-Cookie/Cache-Control/HSTS/JWT chips)
 *   - panel/data/                 (attribution, filter grammar, footprint)
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useMeasuredCssHeights } from '@openheaders/ui/shared/hooks/dom/useMeasuredStickyOffset';
import { ApiRequestsIcon } from '@openheaders/ui/shared/icons';
import { CtaMenu } from './headers/CtaMenu';
import {
  type AnnotatedHeader,
  isAttributionEdited,
} from '../../data/headers/header-attribution';
import { type HeaderFilterToken, hasHeaderQueryError, parseHeaderQuery } from '../../data/headers/header-filter';
import { computeHeaderFootprint } from '../../data/headers/header-footprint';
import { useFutureMatches } from '../../data/future-matches';
import { computeRuleFootprint, formatRuleFootprint } from '../../data/rule-footprint';
import { computeHeaderInsights, type HeaderInsight, type HeaderInsightAction } from '../../data/headers/header-insights';
import { formatHttpVersion } from '../../data/http-version';
import {
  effectiveStatusCode,
  isFailedNetworkRequest,
  statusCellText,
  statusCellTitle,
} from '../../data/request-state';
import {
  currentHarEntry,
  type InspectorRowWithFires,
  lifecycleMimeType,
  lifecycleTransferredBytes,
} from '../../data/inspector-row-projection';
import { buildRowAnnotationMessages, type RowAnnotation } from '../../data/row-annotations';
import type { RulesByUid } from '../../data/rule-create/use-rules-lookup';
import type { SendAgainOffer } from '../../data/send-again';
import { DEFAULT_TEXT_MATCH_CONFIG, type TextMatchConfig } from '../../data/text-match';
import { usePanelOffers } from '../../offers/PanelOffersContext';
import { FilterInput } from '../FilterInput';
import { useModifiedSettings, useResetSettings, useSetting } from '@openheaders/ui/workbench/settings/hooks';
import { GeneralRow } from './headers/GeneralRow';
import { HeaderSection } from './headers/HeaderSection';
import { HEADER_VIEW_MENU_KEYS, HeaderMoreFiltersMenu, HeaderViewMenu } from './headers/HeadersMenus';
import { RedirectCtaMenu } from './headers/RedirectCtaMenu';
import { InsightCard } from './headers/InsightCard';
import { ProvisionalHeadersBanner } from './headers/ProvisionalHeadersBanner';
import { SendAgainMenu } from './headers/SendAgainMenu';
import { formatBytes } from './headers/utils';

export type { HeaderLayoutMode, HeaderSortMode } from './headers/types';

// Raw SectionLabel identifiers — the search plane and row highlight
// join compare against them; HeaderSection localizes the display form.
const RESPONSE_HEADERS_SECTION = 'Response Headers' as const;
const REQUEST_HEADERS_SECTION = 'Request Headers' as const;

export interface HeadersViewProps {
  row: InspectorRowWithFires;
  requestHeaders: readonly AnnotatedHeader[];
  responseHeaders: readonly AnnotatedHeader[];
  /** The row's OH annotations — same classifier output as the grid's
   *  annotation rail; rendered as always-on insight cards above the
   *  header-derived insights. */
  rowAnnotations: readonly RowAnnotation[];
  /** Whether the request headers are provisional — the lifecycle's own flag, OR
   *  a navigation-abandoned row whose net-process status was never confirmed to
   *  the page (browser parity: such rows show "Provisional headers are shown"). */
  provisionalRequestHeaders: boolean;
  rulesByUid: RulesByUid;
  /** Resolves the collection that owns a rule, for `{{collection.X}}` scopes. */
  collectionIdFor: (h: AnnotatedHeader) => string | undefined;
  /** Open the in-panel create popover pre-filled with this header,
   *  anchored to the clicked control (row Override buttons, insight
   *  CTAs, "+ Add Header"). */
  onOverrideHeader: (
    direction: 'request' | 'response',
    headerName: string,
    value: string | undefined,
    anchorEl: HTMLElement,
  ) => void;
  /** Open the URL-action create popover (redirect/delay/block) for this
   *  request, anchored to the clicked CTA button. The view never builds
   *  the draft itself — that lives in `rule-draft-bridge.ts` — but it
   *  does need a callback per CTA so the parent can seed each variant. */
  onCreateRedirect: (anchorEl: HTMLElement) => void;
  onCreateReplaceHost: (anchorEl: HTMLElement) => void;
  onCreateLocalhost: (anchorEl: HTMLElement) => void;
  /** Open the query-param override popover — surfaced here (not just the
   *  Payload tab) because the query string is part of the URL the user is
   *  looking at, and the CTA scaffolds even when the request has none. */
  onOverrideQueryParams: (anchorEl: HTMLElement) => void;
  onCreateDelay: (anchorEl: HTMLElement) => void;
  onCreateCancel: (anchorEl: HTMLElement) => void;
  /** Hand this request off to the workbench's API client as a
   *  pre-filled scratch request (nothing persists until saved). No
   *  anchor — the gesture navigates away instead of opening a popover. */
  onCreateApiRequest: () => void;
  /** The request made again by its page; `null` or absent on a host that
   *  sends nothing again. */
  sendAgain?: SendAgainOffer | null;
  /** Open the request's copy to edit and send. With the offer it draws
   *  "Send again ▾" beside "Create API request"; absent on a host that
   *  hands no request over for an edit. */
  onEditAndSend?: (requestId: string) => void;
  /** Open (or switch to) the Matched Rules tool window — the footprint
   *  chip is its discoverable entry point from the request detail. */
  onShowMatchedRules: () => void;
  searchHighlight?: string;
  searchSection?: string;
  searchLineNumber?: number;
}

export function HeadersView({
  row,
  requestHeaders,
  responseHeaders,
  rowAnnotations,
  provisionalRequestHeaders,
  rulesByUid,
  collectionIdFor,
  onOverrideHeader,
  onCreateRedirect,
  onCreateReplaceHost,
  onCreateLocalhost,
  onOverrideQueryParams,
  onCreateDelay,
  onCreateCancel,
  onCreateApiRequest,
  sendAgain,
  onEditAndSend,
  onShowMatchedRules,
  searchHighlight,
  searchSection,
  searchLineNumber,
}: HeadersViewProps) {
  const t = useT();
  const { createRule: mayCreate } = usePanelOffers();
  const lc = row.lifecycle;
  const har = currentHarEntry(lc);
  // Filter text stays per-tab — it's request-specific scratch state.
  const [filter, setFilter] = useState('');
  const [filterConfig, setFilterConfig] = useState<TextMatchConfig>(DEFAULT_TEXT_MATCH_CONFIG);
  // Everything below is panel-wide and persisted via the shared
  // settings store so the user sets defaults once and they carry across
  // requests, tabs, and panel reopens.
  const [ruleOnly, setRuleOnly] = useSetting('devpanelHeaders.ruleOnly');
  const [securityOnly, setSecurityOnly] = useSetting('devpanelHeaders.securityOnly');
  const [overridableOnly, setOverridableOnly] = useSetting('devpanelHeaders.overridableOnly');
  const [hideNoise, setHideNoise] = useSetting('devpanelHeaders.hideNoise');
  const [layout, setLayout] = useSetting('devpanelHeaders.layout');
  const [sortMode, setSortMode] = useSetting('devpanelHeaders.sortMode');
  const [nameCase, setNameCase] = useSetting('devpanelHeaders.nameCase');
  const [showInsights, setShowInsights] = useSetting('devpanelHeaders.showInsights');
  const [showChips, setShowChips] = useSetting('devpanelHeaders.showChips');
  const toggleRuleOnly = useCallback(() => setRuleOnly(!ruleOnly), [ruleOnly, setRuleOnly]);
  const toggleSecurityOnly = useCallback(() => setSecurityOnly(!securityOnly), [securityOnly, setSecurityOnly]);
  const toggleOverridableOnly = useCallback(
    () => setOverridableOnly(!overridableOnly),
    [overridableOnly, setOverridableOnly],
  );
  const toggleHideNoise = useCallback(() => setHideNoise(!hideNoise), [hideNoise, setHideNoise]);
  const toggleShowInsights = useCallback(() => setShowInsights(!showInsights), [showInsights, setShowInsights]);
  const toggleShowChips = useCallback(() => setShowChips(!showChips), [showChips, setShowChips]);
  const viewMenuModified = useModifiedSettings(HEADER_VIEW_MENU_KEYS);
  const resetViewMenu = useResetSettings(HEADER_VIEW_MENU_KEYS);

  const compiledQuery = useMemo<readonly HeaderFilterToken[]>(() => {
    // The typed query parses under the match config (regex mode makes it
    // one pattern); the quick-toggle synthetic tokens parse separately so
    // they stay property tokens in every mode.
    const tokens = [...parseHeaderQuery(filter, filterConfig)];
    const synthetic: string[] = [];
    if (ruleOnly) synthetic.push('is:rule');
    if (securityOnly) synthetic.push('is:security');
    if (overridableOnly) synthetic.push('is:overridable');
    if (synthetic.length > 0) tokens.push(...parseHeaderQuery(synthetic.join(' ')));
    return tokens;
  }, [filter, filterConfig, ruleOnly, securityOnly, overridableOnly]);
  const filterHasError = useMemo(() => hasHeaderQueryError(compiledQuery), [compiledQuery]);

  // Drift detection (rule-edit only — value/var drift is computed in the
  // row so we can read the resolver there).
  const driftedRows = useMemo<ReadonlySet<AnnotatedHeader>>(() => {
    const out = new Set<AnnotatedHeader>();
    const consider = (rows: readonly AnnotatedHeader[]): void => {
      for (const h of rows) {
        const a = h.attribution;
        if (a.kind === 'server' || a.kind === 'system') continue;
        const liveRule = rulesByUid.get(a.ctx.ruleUid) ?? null;
        if (isAttributionEdited(liveRule, a.ctx)) out.add(h);
      }
    };
    consider(requestHeaders);
    consider(responseHeaders);
    return out;
  }, [requestHeaders, responseHeaders, rulesByUid]);

  const mime = lifecycleMimeType(lc);
  const insights = useMemo<readonly HeaderInsight[]>(
    () =>
      computeHeaderInsights(t, {
        url: lc.url,
        mimeType: mime,
        statusCode: lc.statusCode ?? null,
        requestHeaders,
        responseHeaders,
      }),
    [t, lc.url, mime, lc.statusCode, requestHeaders, responseHeaders],
  );
  const annotationMessages = useMemo(() => buildRowAnnotationMessages(t), [t]);

  const futureMatches = useFutureMatches(row, rulesByUid);
  const footprint = useMemo(
    () =>
      computeRuleFootprint({
        fires: row.fires,
        rulesByUid,
        header: computeHeaderFootprint({
          requestRows: requestHeaders,
          responseRows: responseHeaders,
          driftedRows,
        }),
        futureCount: futureMatches.length,
      }),
    [row.fires, rulesByUid, requestHeaders, responseHeaders, driftedRows, futureMatches.length],
  );
  const footprintText = formatRuleFootprint(footprint);

  const handleInsightAction = (action: HeaderInsightAction, anchorEl: HTMLElement): void => {
    if (action.kind === 'add-header' || action.kind === 'override-header') {
      onOverrideHeader(action.direction, action.headerName, action.value, anchorEl);
    }
  };

  // Measured sticky offsets — see `.dt-headers-pane` in panel-detail.css.
  const paneRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const firstSummaryRef = useRef<HTMLElement | null>(null);
  useMeasuredCssHeights(paneRef, [
    { ref: toolbarRef, cssVar: '--oh-headers-toolbar-h' },
    { ref: firstSummaryRef, cssVar: '--oh-headers-summary-h' },
  ]);

  // The General "Status Code" row reads through the same state machinery as the
  // list status cell, so a canceled / blocked / failed / pending row surfaces
  // its honest state here too (`(canceled)`, `(blocked:other)`, `(failed)
  // net::ERR_…`, `(pending)`) instead of vanishing or showing a stale code.
  const statusLabel = statusCellText(lc);
  const statusCodeNum = effectiveStatusCode(lc);
  const statusClass = isFailedNetworkRequest(lc)
    ? 'dt-kv-val--status-err'
    : statusCodeNum != null && statusCodeNum < 400
      ? 'dt-kv-val--status-ok'
      : '';
  const httpVersion = har?.response?.httpVersion ?? har?.request?.httpVersion;
  const referrerPolicy = responseHeaders.find((h) => h.name.toLowerCase() === 'referrer-policy')?.value;
  const contentEncoding = responseHeaders.find((h) => h.name.toLowerCase() === 'content-encoding')?.value;
  const bytesIn = lifecycleTransferredBytes(lc);
  const decodedSize = har?.response?.content?.size;
  const remoteAddr = har?.serverIPAddress;

  return (
    <div className="dt-headers-pane" ref={paneRef}>
      <div className="dt-header-filter" ref={toolbarRef}>
        <FilterInput
          value={filter}
          onChange={setFilter}
          config={filterConfig}
          onConfigChange={setFilterConfig}
          hasError={filterHasError}
          placeholder={t('panel.inspector.headers.filterPlaceholder')}
          ariaLabel={t('panel.inspector.headers.filterAria')}
        />
        <HeaderMoreFiltersMenu
          ruleOnly={ruleOnly}
          securityOnly={securityOnly}
          overridableOnly={overridableOnly}
          hideNoise={hideNoise}
          onToggleRuleOnly={toggleRuleOnly}
          onToggleSecurityOnly={toggleSecurityOnly}
          onToggleOverridableOnly={toggleOverridableOnly}
          onToggleHideNoise={toggleHideNoise}
        />
        <HeaderViewMenu
          layout={layout}
          sortMode={sortMode}
          nameCase={nameCase}
          showInsights={showInsights}
          showChips={showChips}
          modified={viewMenuModified}
          onLayoutChange={setLayout}
          onSortChange={setSortMode}
          onNameCaseChange={setNameCase}
          onToggleShowInsights={toggleShowInsights}
          onToggleShowChips={toggleShowChips}
          onReset={resetViewMenu}
        />
      </div>

      {footprintText && (
        <button
          type="button"
          className="dt-header-footprint dt-header-footprint--link"
          title={t('panel.inspector.headers.footprintTitle', { rules: footprint.ruleNames.join(', ') })}
          onClick={onShowMatchedRules}
        >
          <span className="dt-header-footprint-dot" aria-hidden="true" />
          <span className="dt-header-footprint-text">{footprintText}</span>
          <span className="dt-header-footprint-open" aria-hidden="true">
            {t('panel.toolWindows.matchedRules')} →
          </span>
        </button>
      )}

      {/* OH row annotations — structural facts about this row (interrupted
        * transfer, never finished, capture fidelity, synthesized row). Not
        * gated by the insights toggle: the grid's annotation glyph promises
        * an explanation here. */}
      {rowAnnotations.length > 0 && (
        <div className="dt-header-insights">
          {rowAnnotations.map((a) => (
            <InsightCard
              key={a.kind}
              insight={{
                id: `row-annotation-${a.kind}`,
                severity: a.severity,
                title: annotationMessages.label(a),
                detail: annotationMessages.detail(a),
              }}
            />
          ))}
        </div>
      )}

      {showInsights && insights.length > 0 && (
        <div className="dt-header-insights">
          {insights.map((ins) => (
            <InsightCard key={ins.id} insight={ins} onAction={mayCreate ? handleInsightAction : undefined} />
          ))}
        </div>
      )}

      <details className="dt-section" open>
        {/* Rule-creation CTAs live on the section summary (same pattern as
          * the header sections' "+ Add Header") — the Headers tab is the
          * primary surface for "I see something I want to change → make a
          * rule for it". */}
        <summary ref={firstSummaryRef}>
          {/* Right-floated (DOM-first so it floats on the CTA line) and
            * not `dt-btn--oh` — this hands off to the API client, not a
            * rule; the workbench's API Requests mark is its identity,
            * and the right edge keeps it apart from the rule CTAs. */}
          <button
            type="button"
            className="dt-btn dt-header-create-api"
            onClick={(e) => {
              e.preventDefault();
              onCreateApiRequest();
            }}
            title={t('panel.inspector.headers.createApiRequestTitle')}
          >
            <ApiRequestsIcon style={{ fontSize: 10, marginRight: 4 }} />
            {t('panel.inspector.headers.createApiRequest')}
          </button>
          {/* Floated after it, so it stands to its left. */}
          {sendAgain && onEditAndSend && <SendAgainMenu offer={sendAgain} onEditAndSend={onEditAndSend} />}
          {t('panel.inspector.headers.generalSection')}
          {mayCreate && (
            <span className="dt-header-general-ctas">
              <RedirectCtaMenu
                onCreateRedirect={onCreateRedirect}
                onCreateReplaceHost={onCreateReplaceHost}
                onCreateLocalhost={onCreateLocalhost}
              />
              <button
                type="button"
                className="dt-btn dt-btn--oh"
                onClick={(e) => {
                  e.preventDefault();
                  onOverrideQueryParams(e.currentTarget);
                }}
                title={t('panel.inspector.headers.overrideQueryParamsTitle')}
              >
                {t('panel.inspector.overrideCta.overrideQueryParams')}
              </button>
              <CtaMenu
                label={t('panel.inspector.headers.more.label')}
                title={t('panel.inspector.headers.more.title')}
                items={[
                  {
                    label: t('panel.inspector.headers.more.delay'),
                    title: t('panel.inspector.headers.more.delayTitle'),
                    onPick: onCreateDelay,
                  },
                  {
                    label: t('panel.inspector.headers.more.block'),
                    title: t('panel.inspector.headers.more.blockTitle'),
                    onPick: onCreateCancel,
                  },
                ]}
              />
            </span>
          )}
        </summary>
        <GeneralRow infoKey="request-url">
          <span className="dt-kv-val" style={{ wordBreak: 'break-all' }}>{lc.url}</span>
        </GeneralRow>
        <GeneralRow infoKey="request-method">
          <span className="dt-kv-val">{lc.method}</span>
        </GeneralRow>
        <GeneralRow infoKey="status-code">
          <span className={`dt-kv-val ${statusClass}`} title={statusCellTitle(lc)}>
            {statusCodeNum != null ? `${statusCodeNum}${lc.statusText ? ` ${lc.statusText}` : ''}` : statusLabel}
          </span>
        </GeneralRow>
        {remoteAddr && (
          <GeneralRow infoKey="remote-address">
            <span className="dt-kv-val">{remoteAddr}</span>
          </GeneralRow>
        )}
        {httpVersion && (
          <GeneralRow infoKey="http-version">
            <span className="dt-kv-val" title={`ALPN: ${httpVersion}`}>{formatHttpVersion(httpVersion)}</span>
          </GeneralRow>
        )}
        {contentEncoding && (
          <GeneralRow infoKey="compression">
            <span className="dt-kv-val">{contentEncoding}</span>
          </GeneralRow>
        )}
        {bytesIn != null && bytesIn > 0 && (
          <GeneralRow infoKey="transferred">
            <span className="dt-kv-val">
              {formatBytes(bytesIn)}
              {decodedSize != null && decodedSize > 0 && decodedSize !== bytesIn
                ? ` ${t('panel.inspector.headers.general.decodedSuffix', { size: formatBytes(decodedSize) })}`
                : ''}
            </span>
          </GeneralRow>
        )}
        {referrerPolicy && (
          <GeneralRow infoKey="referrer-policy">
            <span className="dt-kv-val">{referrerPolicy}</span>
          </GeneralRow>
        )}
      </details>

      <HeaderSection
        label={RESPONSE_HEADERS_SECTION}
        direction="response"
        rows={responseHeaders}
        row={row}
        rulesByUid={rulesByUid}
        collectionIdFor={collectionIdFor}
        compiledQuery={compiledQuery}
        hideNoise={hideNoise}
        layout={layout}
        sortMode={sortMode}
        nameCase={nameCase}
        showChips={showChips}
        driftedRows={driftedRows}
        onOverrideHeader={mayCreate ? onOverrideHeader : undefined}
        searchHighlight={searchHighlight}
        searchSection={searchSection}
        searchLineNumber={searchLineNumber}
      />

      <HeaderSection
        label={REQUEST_HEADERS_SECTION}
        direction="request"
        rows={requestHeaders}
        row={row}
        rulesByUid={rulesByUid}
        collectionIdFor={collectionIdFor}
        compiledQuery={compiledQuery}
        hideNoise={hideNoise}
        layout={layout}
        sortMode={sortMode}
        nameCase={nameCase}
        showChips={showChips}
        driftedRows={driftedRows}
        onOverrideHeader={mayCreate ? onOverrideHeader : undefined}
        searchHighlight={searchHighlight}
        searchSection={searchSection}
        searchLineNumber={searchLineNumber}
        provisional={provisionalRequestHeaders}
        banner={provisionalRequestHeaders ? <ProvisionalHeadersBanner cached={lc.fromCache === true} /> : undefined}
      />
    </div>
  );
}

export default HeadersView;
