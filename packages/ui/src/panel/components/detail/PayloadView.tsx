import { EyeOutlined } from '@ant-design/icons';
import { lazy, Suspense, useMemo, useState } from 'react';
import type { RequestOverride } from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry, Rule } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { detectValueType } from '@openheaders/ui/shared/value-detection';
import { useValueViewAction } from '@openheaders/ui/workbench/components/value-editors/useValueViewAction';
import type { PendingRequestBodyOverride } from '../../data/pending-request-body-override';
import type { BodyState } from '../../data/response-body-state';
import { addsToUnkeptNotice } from '../../data/send-again';
import type { SentBodyWay } from '../../data/sent-body';
import { useOpenValueViewDocument } from '../../data/value-view-intent';
import { useRulePopover } from '../RulePopoverHost';
import BodyStateView from './BodyStateView';
import { type DualMode, DualModeButtons, SwapSidesButton } from './DualViewControls';
import { HighlightedText } from './HighlightedText';
import { overrideLabels } from './override-labels';
import OverrideBodyButton from './OverrideBodyButton';
import { PendingOverrideLine, type PendingOverrideLinks, PendingScriptBody } from './pending-override';
import SentBodyView, { type SentBodyLinks } from './SentBodyView';
import Skeleton from './Skeleton';
import SplitBodyView from './SplitBodyView';
import TextBodyViewer from './TextBodyViewer';

// Lazy: keeps Monaco's diff bundle out of the panel's initial chunk —
// it only loads when a two-sided override is actually inspected.
const DiffBodyView = lazy(() => import('./DiffBodyView'));

type QsViewMode = 'parsed' | 'source' | 'url-encoded';

function buildSourceString(params: Array<{ name: string; value: string }>): string {
  return params.map((p) => `${p.name}=${p.value}`).join('&');
}

function buildUrlEncodedString(params: Array<{ name: string; value: string }>): string {
  return params.map((p) => `${encodeURIComponent(p.name)}=${encodeURIComponent(p.value)}`).join('&');
}

/**
 * One parsed key/value row (query param or form field). Values are
 * single-decoded wire text (the correlators' har synth) — never decoded
 * again here. A registry hit adds a hover-revealed view icon opening
 * the shared modals read-only; detection is memoized per value and
 * display-only, so nothing is ever re-written.
 */
function PayloadRow({ name, value, highlight }: { name: string; value: string; highlight?: string }) {
  const detected = useMemo(() => detectValueType(value), [value]);
  const openValueView = useOpenValueViewDocument();
  const { viewProps, glance, viewerModal } = useValueViewAction(detected, {
    openAsTab: openValueView,
    sourceLabel: name,
  });
  return (
    <div className="dt-payload-row">
      <span className="dt-payload-key">
        <HighlightedText text={name} query={highlight} />
      </span>
      <span className="dt-payload-val">
        <HighlightedText text={value} query={highlight} />
        {'viewTooltip' in viewProps &&
          glance(
            <button
              type="button"
              className="dt-btn dt-btn-primary dt-payload-view-btn"
              title={viewProps.viewTooltip}
              aria-label={viewProps.viewTooltip}
            >
              <EyeOutlined />
            </button>,
          )}
      </span>
      {viewerModal}
    </div>
  );
}

function QsToggle({ mode, onModeChange }: { mode: QsViewMode; onModeChange: (m: QsViewMode) => void }) {
  const t = useT();
  // The two modes the current one can switch to — each button offers the
  // view it is not currently showing.
  const allModes: Array<{ target: QsViewMode; label: string }> = [
    { target: 'parsed', label: t('panel.inspector.payload.viewParsed') },
    { target: 'source', label: t('panel.inspector.payload.viewSource') },
    { target: 'url-encoded', label: t('panel.inspector.payload.viewUrlEncoded') },
  ];
  const others = allModes.filter((o) => o.target !== mode);
  return (
    <span className="dt-payload-toggles">
      {others.map((o) => (
        <button key={o.target} type="button" className="dt-payload-toggle-btn" onClick={() => onModeChange(o.target)}>
          {o.label}
        </button>
      ))}
    </span>
  );
}

interface RequestBodyDualViewProps {
  /** The page's body as composed, before the rule rewrote it. */
  originalText: string;
  /** The body that actually went to the server. */
  sentText: string;
  declaredMime: string;
  searchQuery?: string;
  dualMode: DualMode;
  onDualModeChange: (mode: DualMode) => void;
  swapped: boolean;
  onSwapSides: () => void;
  /** Override CTAs for the bottom toolbar — ride the modified pane in the
   *  split (the original pane is read-only) and the diff's single bar. */
  overrideAction?: React.ReactNode;
}

/**
 * Two-sided request-body view (a request-body rule fired) — the same
 * anatomy as the Response tab's dual view: Monaco diff by default
 * (original-left convention), a "Full request" split leading with the
 * modified body, and the swap-sides control on the caption row.
 */
function RequestBodyDualView({
  originalText,
  sentText,
  declaredMime,
  searchQuery,
  dualMode,
  onDualModeChange,
  swapped,
  onSwapSides,
  overrideAction,
}: RequestBodyDualViewProps) {
  const t = useT();
  const labels = useMemo(() => overrideLabels(t), [t]);
  const modeButtons = (
    <DualModeButtons
      mode={dualMode}
      onModeChange={onDualModeChange}
      splitModeLabel={t('panel.inspector.dualView.fullRequest')}
    />
  );

  if (dualMode === 'diff') {
    const sides = swapped
      ? {
          original: sentText,
          modified: originalText,
          originalLabel: labels.requestModified,
          modifiedLabel: labels.requestOriginal,
        }
      : {
          original: originalText,
          modified: sentText,
          originalLabel: labels.requestOriginal,
          modifiedLabel: labels.requestModified,
        };
    return (
      <div className="dt-payload-body-wrap">
        <div className="dt-body-dual">
          <Suspense fallback={<Skeleton />}>
            <DiffBodyView
              original={sides.original}
              modified={sides.modified}
              originalLabel={sides.originalLabel}
              modifiedLabel={sides.modifiedLabel}
              declaredMime={declaredMime}
              controls={modeButtons}
              onSwapSides={onSwapSides}
              overrideAction={overrideAction}
            />
          </Suspense>
        </div>
      </div>
    );
  }

  const modifiedPane = (rightmost: boolean) => (
    <TextBodyViewer
      text={sentText}
      declaredMime={declaredMime}
      searchQuery={searchQuery}
      toolbarAction={overrideAction}
      toolbarTrailing={rightmost ? modeButtons : undefined}
    />
  );
  const originalPane = (rightmost: boolean) => (
    <TextBodyViewer
      text={originalText}
      declaredMime={declaredMime}
      toolbarTrailing={rightmost ? modeButtons : undefined}
    />
  );
  const headerAction = <SwapSidesButton onSwap={onSwapSides} />;

  return (
    <div className="dt-payload-body-wrap">
      {swapped ? (
        <SplitBodyView
          startLabel={labels.requestOriginal}
          start={originalPane(false)}
          endLabel={labels.requestModified}
          end={modifiedPane(true)}
          headerAction={headerAction}
        />
      ) : (
        <SplitBodyView
          startLabel={labels.requestModified}
          start={modifiedPane(false)}
          endLabel={labels.requestOriginal}
          end={originalPane(true)}
          headerAction={headerAction}
        />
      )}
    </div>
  );
}

interface PendingRequestBodyViewProps {
  pending: PendingRequestBodyOverride;
  links?: PendingOverrideLinks;
  /** The request's own body as the section draws it; `trailing` rides its
   *  toolbar where the pane stands rightmost. */
  ownPane: (trailing?: React.ReactNode) => React.ReactNode;
  /** The request's own body where the record holds it as a text: the diff is offered. */
  ownText?: string;
  declaredMime: string;
}

/**
 * The comparison made ahead of time — a live request-body rule would meet
 * the request next time, none having fired on it — with the Response tab's
 * anatomy: the line that says how to see the rule applied, over the
 * request's own body beside the body the rule would send. It opens on the
 * two whole bodies; the diff is one press away where both are text. The
 * override CTAs stand under it, in the section's own bar: two of them do
 * not fit a pane's toolbar.
 */
function PendingRequestBodyView({ pending, links, ownPane, ownText, declaredMime }: PendingRequestBodyViewProps) {
  const t = useT();
  const labels = useMemo(() => overrideLabels(t), [t]);
  const [mode, setMode] = useState<DualMode>('split');
  const [swapped, setSwapped] = useState(false);
  const onSwapSides = () => setSwapped((s) => !s);
  const line = <PendingOverrideLine ruleName={pending.rule.name} links={links} />;
  const ruleText = pending.body.kind === 'fixed' ? pending.body.content : undefined;
  const modeButtons =
    ownText !== undefined && ruleText !== undefined ? (
      <DualModeButtons mode={mode} onModeChange={setMode} splitModeLabel={t('panel.inspector.dualView.fullRequest')} />
    ) : undefined;

  if (mode === 'diff' && ownText !== undefined && ruleText !== undefined) {
    const own = { content: ownText, label: labels.responseThisRequest };
    const next = { content: ruleText, label: labels.responseNextRequest };
    const [before, after] = swapped ? [next, own] : [own, next];
    return (
      <div className="dt-payload-body-wrap">
        <div className="dt-body-dual">
          {line}
          <Suspense fallback={<Skeleton />}>
            <DiffBodyView
              original={before.content}
              modified={after.content}
              originalLabel={before.label}
              modifiedLabel={after.label}
              declaredMime={declaredMime}
              controls={modeButtons}
              onSwapSides={onSwapSides}
            />
          </Suspense>
        </div>
      </div>
    );
  }

  const rulePane = (rightmost: boolean) =>
    ruleText === undefined ? (
      <PendingScriptBody of="request-body" />
    ) : (
      <TextBodyViewer
        text={ruleText}
        declaredMime={declaredMime}
        toolbarTrailing={rightmost ? modeButtons : undefined}
      />
    );
  const headerAction = <SwapSidesButton onSwap={onSwapSides} />;

  return (
    <div className="dt-payload-body-wrap">
      <div className="dt-body-dual">
        {line}
        {swapped ? (
          <SplitBodyView
            startLabel={labels.responseNextRequest}
            start={rulePane(false)}
            endLabel={labels.responseThisRequest}
            end={ownPane(modeButtons)}
            headerAction={headerAction}
          />
        ) : (
          <SplitBodyView
            startLabel={labels.responseThisRequest}
            start={ownPane()}
            endLabel={labels.responseNextRequest}
            end={rulePane(true)}
            headerAction={headerAction}
          />
        )}
      </div>
    </div>
  );
}

interface PayloadViewProps {
  /** The request's entry; `null` for a request with no answer yet, whose body is `sentBody`'s to draw. */
  har: InspectorHarEntry | null;
  /** Query string the user just searched for. Highlighted in the
   *  matching section's body (Query Params or Request Body) so they
   *  can see where the match lives. */
  searchHighlight?: string;
  /** Section the search matched on (engine-side name: "Query Params"
   *  or "Request Body"). Used to scope highlighting to the right pane —
   *  without it, a search for "value" would light up both panes even
   *  though the match came from only one. */
  searchSection?: string;
  /** Open the request-body create popover pre-filled from the capture,
   *  anchored to the CTA button. */
  onOverrideRequestBody?: (anchorEl: HTMLElement) => void;
  /** Open the query-param create popover pre-filled from the capture,
   *  anchored to the CTA button. */
  onOverrideQueryParams?: (anchorEl: HTMLElement) => void;
  /** Live request-body rule that fired on this request — flips the CTA
   *  from create ("Override request body") to edit (quick-edit popover
   *  targeting this rule). Same flip as the Response tab. */
  firedRequestBodyRule?: Rule | null;
  /** Live query-param rule that fired on this request — same flip for
   *  the query-params CTA. */
  firedQueryParamRule?: Rule | null;
  /** Two-sided request-body capture (a request-body rule fired): the page's
   *  original body beside what actually went on the wire. Splits the Request
   *  Body section when present. */
  requestOverride?: RequestOverride;
  /** The way to a body the record does not hold, with the Content-Type the
   *  request declared: the Request Body section draws that body, or why it is
   *  not there, and where that notice can lead. Absent where the record
   *  holds the body or knows of none. */
  sentBody?: { requestId: string; way: SentBodyWay; mime: string; links?: SentBodyLinks } | null;
  /** A live request-body rule the request would meet if made again, none
   *  having fired on it: the body it would send stands beside the request's
   *  own, and the CTA edits it instead of scaffolding a second rule. */
  pendingOverride?: PendingRequestBodyOverride | null;
  /** Where the line over that comparison can lead. */
  pendingLinks?: PendingOverrideLinks;
}

export default function PayloadView({
  har,
  searchHighlight,
  searchSection,
  onOverrideRequestBody,
  onOverrideQueryParams,
  firedRequestBodyRule,
  firedQueryParamRule,
  requestOverride,
  sentBody,
  pendingOverride,
  pendingLinks,
}: PayloadViewProps) {
  const t = useT();
  const rulePopover = useRulePopover();
  const queryString = har?.request?.queryString ?? [];
  const postData = sentBody ? undefined : har?.request?.postData;
  const [qsMode, setQsMode] = useState<QsViewMode>('parsed');
  const [dualMode, setDualMode] = useState<DualMode>('diff');
  const [swapped, setSwapped] = useState(false);
  // A body that is not text is kept as its bytes beside a text that is not
  // them: it is drawn as bytes are, as a response that is not text is.
  const keptBytes = sentBody ? undefined : har?._ohRequestBodyBase64;
  const bytesState = useMemo<BodyState | null>(
    () => (keptBytes === undefined ? null : { kind: 'binary', base64: keptBytes }),
    [keptBytes],
  );
  // A rule that fired keeps its own comparison, whatever would meet the request next.
  const pending = requestOverride?.original?.body ? null : (pendingOverride ?? null);
  // Both override CTAs are rule scaffolds, not mirrors of the captured
  // data (same as the Headers tab's always-present Redirect/Delay/Cancel):
  // a request can take a query string or body it doesn't currently carry,
  // so we offer both whenever the handlers are wired and let the editor
  // open empty when there's nothing to pre-fill. When a rule of that type
  // already fired here, or one would on the next request, the CTA edits
  // THAT rule in place instead of scaffolding a second one over it — same
  // dispatch as the Response tab.
  const queryOverrideAction = firedQueryParamRule ? (
    <OverrideBodyButton
      label={t('panel.inspector.overrideCta.editQueryParams')}
      title={t('panel.inspector.overrideCta.editQueryParamsTitle')}
      onClick={(e) => rulePopover.open({ anchorEl: e.currentTarget, rule: firedQueryParamRule }, { pinned: true })}
    />
  ) : onOverrideQueryParams ? (
    <OverrideBodyButton
      label={t('panel.inspector.overrideCta.overrideQueryParams')}
      title={t('panel.inspector.overrideCta.overrideQueryParamsTitle')}
      onClick={(e) => onOverrideQueryParams(e.currentTarget)}
    />
  ) : undefined;
  const bodyRuleToEdit = firedRequestBodyRule ?? pending?.rule ?? null;
  const bodyOverrideAction = bodyRuleToEdit ? (
    <OverrideBodyButton
      label={t('panel.inspector.overrideCta.editRequestBody')}
      title={t(
        firedRequestBodyRule
          ? 'panel.inspector.overrideCta.editRequestBodyTitle'
          : 'panel.inspector.overrideCta.editPendingOverrideTitle',
      )}
      onClick={(e) => rulePopover.open({ anchorEl: e.currentTarget, rule: bodyRuleToEdit }, { pinned: true })}
    />
  ) : onOverrideRequestBody ? (
    <OverrideBodyButton
      label={t('panel.inspector.overrideCta.overrideRequestBody')}
      title={t('panel.inspector.overrideCta.overrideRequestBodyTitle')}
      onClick={(e) => onOverrideRequestBody(e.currentTarget)}
    />
  ) : undefined;

  const qsHighlight = searchSection === 'Query Params' ? searchHighlight : undefined;
  const bodyHighlight = searchSection === 'Request Body' ? searchHighlight : undefined;

  // Structured post data (form params) renders as a key/value table.
  // Unstructured post data (raw text body) routes through the unified
  // `TextBodyViewer` — same pipeline as the response body: Prettier +
  // Monaco viewer + theme + sniffer pill for misdeclared Content-Types.
  const hasStructuredPostData = postData?.params && postData.params.length > 0;

  // Both CTAs ride the body viewer's bottom toolbar (after the cursor
  // readout, behind its divider — same slot as the Response tab's
  // Override CTA). The pinned footer only remains for layouts without
  // that toolbar: the structured form-param table and the no-body case.
  // A body the record does not hold carries them in its own toolbar.
  const toolbarCtas =
    queryOverrideAction || bodyOverrideAction ? (
      <>
        {queryOverrideAction}
        {bodyOverrideAction}
      </>
    ) : undefined;
  const bodyHostsToolbarCtas = !pending && (sentBody != null || (postData != null && !hasStructuredPostData));
  const bodyToolbarCtas = bodyHostsToolbarCtas ? toolbarCtas : undefined;

  // The request's own body as the record holds it: form fields as a table,
  // bytes as bytes, anything else as a text.
  const formTable = (inPane: boolean) => (
    <div className={inPane ? 'dt-payload-table dt-payload-table--pane' : 'dt-payload-table'}>
      {postData?.params?.map((p, i) => (
        <PayloadRow key={`p-${i}-${p.name}`} name={p.name} value={p.value ?? ''} highlight={bodyHighlight} />
      ))}
    </div>
  );
  const recordedBody = (trailing?: React.ReactNode) =>
    bytesState ? (
      <BodyStateView
        state={bytesState}
        declaredMime={postData?.mimeType ?? ''}
        toolbarAction={bodyToolbarCtas}
        toolbarTrailing={trailing}
      />
    ) : (
      <TextBodyViewer
        text={postData?.text ?? ''}
        declaredMime={postData?.mimeType ?? ''}
        searchQuery={bodyHighlight}
        toolbarAction={bodyToolbarCtas}
        toolbarTrailing={trailing}
      />
    );
  const sentBodyView = sentBody && (
    <SentBodyView
      requestId={sentBody.requestId}
      way={sentBody.way}
      links={sentBody.links}
      declaredMime={sentBody.mime}
      toolbarAction={bodyToolbarCtas}
    />
  );
  // Over a notice that the body was not kept, the line does not say the want of it again.
  const sendAgain = pendingLinks?.sendAgain;
  const linksOverSentBody: PendingOverrideLinks | undefined =
    sentBody && sentBody.way !== 'ask' && sendAgain && !addsToUnkeptNotice(sendAgain)
      ? { ...pendingLinks, sendAgain: null }
      : pendingLinks;

  return (
    <div className="dt-payload-view">
      <div className="dt-payload-sections">
        {queryString.length > 0 && (
          <details className="dt-section" open>
            <summary>
              {t('panel.inspector.payload.queryStringParameters')}
              <QsToggle mode={qsMode} onModeChange={setQsMode} />
            </summary>
            {qsMode === 'parsed' ? (
              <div className="dt-payload-table">
                {/* HAR queryString entries arrive DECODED (URLSearchParams
                    in the correlators' har synth) — a second decode here
                    corrupts values whose decoded text still looks encoded
                    and throws on a bare `%`. */}
                {queryString.map((q, i) => (
                  <PayloadRow key={`q-${i}-${q.name}`} name={q.name} value={q.value} highlight={qsHighlight} />
                ))}
              </div>
            ) : (
              <pre className="dt-body-pre" style={{ margin: '4px 12px' }}>
                <HighlightedText
                  text={qsMode === 'source' ? buildSourceString(queryString) : buildUrlEncodedString(queryString)}
                  query={qsHighlight}
                />
              </pre>
            )}
          </details>
        )}

        {postData && (
          // The raw-text body fills the remaining pane height so Monaco owns
          // the scroll; the structured form-param table stays natural-flow,
          // but for the comparison made ahead of time, which fills it too.
          <details
            className={hasStructuredPostData && !pending ? 'dt-section' : 'dt-section dt-payload-body-section'}
            open
          >
            <summary>{t('panel.inspector.payload.requestBody', { mime: postData.mimeType ?? '' })}</summary>
            {hasStructuredPostData ? (
              pending ? (
                <PendingRequestBodyView
                  pending={pending}
                  links={pendingLinks}
                  ownPane={() => formTable(true)}
                  declaredMime={postData.mimeType ?? ''}
                />
              ) : (
                formTable(false)
              )
            ) : requestOverride?.original?.body ? (
              // A request-body rule fired: the page's original body against
              // what actually went to the server — same dual view as the
              // Response tab (diff by default, Full request split, swap-sides
              // in the corner).
              <RequestBodyDualView
                originalText={requestOverride.original.body.content}
                sentText={requestOverride.sent.body?.content ?? postData.text ?? ''}
                declaredMime={postData.mimeType ?? ''}
                searchQuery={bodyHighlight}
                dualMode={dualMode}
                onDualModeChange={setDualMode}
                swapped={swapped}
                onSwapSides={() => setSwapped((s) => !s)}
                overrideAction={toolbarCtas}
              />
            ) : pending ? (
              <PendingRequestBodyView
                pending={pending}
                links={pendingLinks}
                ownPane={recordedBody}
                ownText={bytesState ? undefined : (postData.text ?? '')}
                declaredMime={postData.mimeType ?? ''}
              />
            ) : (
              <div className="dt-payload-body-wrap">{recordedBody()}</div>
            )}
          </details>
        )}

        {sentBody && (
          <details className="dt-section dt-payload-body-section" open>
            <summary>{t('panel.inspector.payload.requestBody', { mime: sentBody.mime })}</summary>
            {pending ? (
              <PendingRequestBodyView
                pending={pending}
                links={linksOverSentBody}
                ownPane={() => sentBodyView}
                declaredMime={sentBody.mime}
              />
            ) : (
              <div className="dt-payload-body-wrap">{sentBodyView}</div>
            )}
          </details>
        )}
      </div>

      {/* Pinned bottom footer — host for the CTAs when no body viewer
        * toolbar is on screen to carry them, and under a comparison made
        * ahead of time. */}
      {toolbarCtas && !bodyHostsToolbarCtas && (
        <div className="dt-response-toolbar dt-payload-footer">{toolbarCtas}</div>
      )}
    </div>
  );
}
