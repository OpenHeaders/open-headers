import type { ResponseRuleDraft, Rule } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { lazy, type ReactNode, Suspense, useMemo, useState } from 'react';
import { type InspectorRowWithFires, lifecycleTransferredBytes } from '../data/inspector-row-projection';
import type { PendingResponseOverride } from '../data/pending-response-override';
import {
  type BodyState,
  classifyBodyState,
  classifyResponseSnapshot,
  responseReadingMime,
  snapshotMime,
} from '../data/response-body-state';
import type { BodyNoticeLinks } from './detail/body-notice';
import BodyStateView from './detail/BodyStateView';
import { type DualMode, DualModeButtons, SwapSidesButton } from './detail/DualViewControls';
import OverrideBodyButton from './detail/OverrideBodyButton';
import { overrideLabels } from './detail/override-labels';
import { PendingOverrideLine, type PendingOverrideLinks, PendingScriptBody } from './detail/pending-override';
import Skeleton from './detail/Skeleton';
import SplitBodyView from './detail/SplitBodyView';
import { useRulePopover } from './RulePopoverHost';

// Lazy: keeps Monaco's diff bundle out of the panel's initial chunk —
// it only loads when a two-sided override is actually inspected.
const DiffBodyView = lazy(() => import('./detail/DiffBodyView'));

interface ResponseBodyViewProps {
  row: InspectorRowWithFires;
  /** Whether anything can still be asked for a body the row does not hold. */
  bodyOnDemand: boolean;
  /** Where the notice of a body that is not shown can lead. */
  noticeLinks?: BodyNoticeLinks;
  searchHighlight?: string;
  searchLineNumber?: number;
  /** N-th occurrence of `searchHighlight` in this body (0-based). */
  searchMatchIndex?: number;
  /** Build the captured-response draft the create popover (and its
   *  workbench handoff) seeds from. */
  buildOverrideDraft?: () => ResponseRuleDraft;
  /** Live response rule that fired on this request — flips the CTA
   *  from "Override Response" (create) to "Edit override" (quick-edit
   *  popover targeting this rule). */
  firedResponseRule?: Rule | null;
  /** A live response rule the request would meet if made again, none
   *  having fired on it: its body stands beside the request's own, and
   *  the CTA edits it instead of scaffolding a second rule. */
  pendingOverride?: PendingResponseOverride | null;
  /** Where the line over that comparison can lead. */
  pendingLinks?: PendingOverrideLinks;
  /** "Add to Mock", drawn after the override CTA wherever that stands; absent where the person may not make a mock. */
  mockAction?: ReactNode;
}

/** The side of a two-sided view that is not the body the page received. */
interface OtherSide {
  /** `null` for a body a script works out when the request runs. */
  state: BodyState | null;
  mime: string;
  label: string;
  servedLabel: string;
  /** In a diff the served body is the changed side (a rule fired on it),
   *  or the side the change is read from (a rule yet to fire). */
  servedIsChanged: boolean;
  byteCount: number;
}

/**
 * The Response tab. Renders the body the page received — and beside it,
 * where there is one, the other side of a response rule's effect:
 *
 *   - a rule modified a real (`network`-source) exchange: the real server
 *     response (Modified | Original);
 *   - a live rule would meet the request next time, none having fired on
 *     it: the body that rule would hand the page (This request | Next
 *     request), under a line that says how to see it applied.
 *
 * A fired rule's view opens as a Monaco diff (both bodies text, unchanged
 * rows collapsed) with a Full-response toggle for the split view; the view
 * made ahead of time opens as the split, with the diff one press away;
 * non-text pairs are always the split. The body rendering itself lives
 * in the shared {@link BodyStateView}; this component only decides
 * single-pane vs two-sided and classifies each side.
 */
export function ResponseBodyView({
  row,
  bodyOnDemand,
  noticeLinks,
  searchHighlight,
  searchMatchIndex,
  buildOverrideDraft,
  firedResponseRule,
  pendingOverride,
  pendingLinks,
  mockAction,
}: ResponseBodyViewProps) {
  const t = useT();
  const labels = useMemo(() => overrideLabels(t), [t]);
  const rulePopover = useRulePopover();
  const lc = row.lifecycle;
  const declaredMime = responseReadingMime(lc);
  const servedState = useMemo(() => classifyBodyState(lc, bodyOnDemand), [lc, bodyOnDemand]);
  const fallbackBytes = lifecycleTransferredBytes(lc) ?? 0;
  const [chosenMode, setChosenMode] = useState<DualMode | null>(null);
  const [swapped, setSwapped] = useState(false);
  const original = lc.responseOverride?.original;
  const pending = original ? null : (pendingOverride ?? null);
  // A rule that fired opens on what it changed. A comparison made ahead of
  // time opens on the two whole bodies: a rule saved as the response was
  // captured changes nothing a diff could show. The mode buttons switch either.
  const dualMode = chosenMode ?? (pending ? 'split' : 'diff');
  // When a response rule fired on this request, or one would on the next,
  // the CTA edits THAT rule in place (pinned quick-editor popover — Save
  // affects the next requests) instead of scaffolding a second rule over
  // it. Otherwise the CTA opens the same popover in create mode, seeded
  // from the captured response.
  const ruleToEdit = firedResponseRule ?? pending?.rule ?? null;
  const overrideAction = ruleToEdit ? (
    <OverrideBodyButton
      label={t('panel.inspector.overrideCta.editOverride')}
      title={t(
        firedResponseRule
          ? 'panel.inspector.overrideCta.editOverrideTitle'
          : 'panel.inspector.overrideCta.editPendingOverrideTitle',
      )}
      onClick={(e) => rulePopover.open({ anchorEl: e.currentTarget, rule: ruleToEdit }, { pinned: true })}
    />
  ) : buildOverrideDraft ? (
    <OverrideBodyButton
      label={t('panel.inspector.overrideCta.overrideResponse')}
      title={t('panel.inspector.overrideCta.overrideResponseTitle')}
      onClick={(e) =>
        rulePopover.open(
          { mode: 'create-response', anchorEl: e.currentTarget, draft: buildOverrideDraft(), requestId: lc.requestId },
          { pinned: true },
        )
      }
    />
  ) : undefined;
  // What the bar offers of this response: a rule made of it, then a route of a mock made of it.
  const actions =
    overrideAction || mockAction ? (
      <>
        {overrideAction}
        {mockAction}
      </>
    ) : undefined;

  const other: OtherSide | null = original
    ? {
        state: classifyResponseSnapshot(original),
        mime: snapshotMime(original) || declaredMime,
        label: labels.responseOriginal,
        servedLabel: labels.responseModified,
        servedIsChanged: true,
        byteCount: fallbackBytes,
      }
    : pending
      ? {
          state: pending.body.kind === 'fixed' ? pending.body.state : null,
          mime: (pending.body.kind === 'fixed' && pending.body.mime) || declaredMime,
          label: labels.responseNextRequest,
          servedLabel: labels.responseThisRequest,
          servedIsChanged: false,
          byteCount: pending.body.kind === 'fixed' ? pending.body.size : 0,
        }
      : null;

  if (other === null) {
    return (
      <BodyStateView
        state={servedState}
        declaredMime={declaredMime}
        searchHighlight={searchHighlight}
        searchMatchIndex={searchMatchIndex}
        toolbarAction={actions}
        fallbackByteCount={fallbackBytes}
        noticeLinks={noticeLinks}
      />
    );
  }

  // Two-sided. One bottom row everywhere, with the mode buttons pinned to
  // the view's far right (DiffBodyView's bar right-aligns them; the split
  // carries them in whichever pane sits rightmost) and the swap-sides
  // control riding the caption row, next to the titles it flips. The diff
  // reads left to right from the body before the rule to the body after
  // it; the split leads with the body the page received; the swap control
  // flips either. The other pane is read-only (no Override CTA).
  const line = pending ? <PendingOverrideLine ruleName={pending.rule.name} links={pendingLinks} /> : null;
  const canDiff = servedState.kind === 'text' && other.state?.kind === 'text';
  const onSwapSides = () => setSwapped((s) => !s);
  const modeButtons = canDiff ? (
    <DualModeButtons mode={dualMode} onModeChange={setChosenMode} splitModeLabel={t('panel.inspector.dualView.fullResponse')} />
  ) : undefined;

  if (dualMode === 'diff' && servedState.kind === 'text' && other.state?.kind === 'text') {
    const served = { content: servedState.content, label: other.servedLabel };
    const beside = { content: other.state.content, label: other.label };
    const [before, after] = other.servedIsChanged !== swapped ? [beside, served] : [served, beside];
    return (
      <div className="dt-body-dual">
        {line}
        <Suspense fallback={<Skeleton />}>
          <DiffBodyView
            original={before.content}
            modified={after.content}
            originalLabel={before.label}
            modifiedLabel={after.label}
            declaredMime={other.mime}
            controls={modeButtons}
            onSwapSides={onSwapSides}
            overrideAction={actions}
          />
        </Suspense>
      </div>
    );
  }

  const servedPane = (rightmost: boolean) => (
    <BodyStateView
      state={servedState}
      declaredMime={declaredMime}
      searchHighlight={searchHighlight}
      searchMatchIndex={searchMatchIndex}
      toolbarAction={actions}
      toolbarTrailing={rightmost ? modeButtons : undefined}
      fallbackByteCount={fallbackBytes}
      noticeLinks={noticeLinks}
    />
  );
  const otherPane = (rightmost: boolean) =>
    other.state ? (
      <BodyStateView
        state={other.state}
        declaredMime={other.mime}
        toolbarTrailing={rightmost ? modeButtons : undefined}
        fallbackByteCount={other.byteCount}
      />
    ) : (
      <PendingScriptBody />
    );

  const split = swapped ? (
    <SplitBodyView
      startLabel={other.label}
      start={otherPane(false)}
      endLabel={other.servedLabel}
      end={servedPane(true)}
      headerAction={<SwapSidesButton onSwap={onSwapSides} />}
    />
  ) : (
    <SplitBodyView
      startLabel={other.servedLabel}
      start={servedPane(false)}
      endLabel={other.label}
      end={otherPane(true)}
      headerAction={<SwapSidesButton onSwap={onSwapSides} />}
    />
  );
  if (line === null) return split;
  return (
    <div className="dt-body-dual">
      {line}
      {split}
    </div>
  );
}
