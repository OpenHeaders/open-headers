import type { ResponseRuleDraft, Rule } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type ReactNode, useMemo, useState } from 'react';
import { currentHarEntry, type InspectorRowWithFires, lifecycleTransferredBytes } from '../../data/inspector-row-projection';
import type { PendingResponseOverride } from '../../data/pending-response-override';
import {
  classifyBodyState,
  classifyResponseSnapshot,
  responseReadingMime,
  snapshotMime,
} from '../../data/response-body-state';
import { useRulePopover } from '../RulePopoverHost';
import { SwapSidesButton } from './DualViewControls';
import OverrideBodyButton from './OverrideBodyButton';
import { overrideLabels } from './override-labels';
import type { BodyNoticeLinks } from './body-notice';
import { PendingOverrideLine, type PendingOverrideLinks, PendingScriptBody } from './pending-override';
import PreviewPane from './PreviewPane';
import SplitBodyView from './SplitBodyView';

interface PreviewViewProps {
  row: InspectorRowWithFires;
  /** Whether anything can still be asked for a body the row does not hold. */
  bodyOnDemand: boolean;
  /** Where the notice of a body that is not shown can lead. */
  noticeLinks?: BodyNoticeLinks;
  /** Build the captured-response draft the create popover seeds from. */
  buildOverrideDraft?: () => ResponseRuleDraft;
  /** Live response rule that fired on this request — flips the CTA
   *  from "Override Response" (create) to "Edit override" (quick-edit
   *  popover targeting this rule). Same flip as the Response tab. */
  firedResponseRule?: Rule | null;
  /** A live response rule the request would meet if made again, none
   *  having fired on it. Same comparison and CTA as the Response tab. */
  pendingOverride?: PendingResponseOverride | null;
  /** Where the line over that comparison can lead. */
  pendingLinks?: PendingOverrideLinks;
  /** "Add to Mock", drawn after the override CTA; absent where the person may not make a mock. */
  mockAction?: ReactNode;
}

/**
 * The Preview tab — pretty-printed body the page received, and (for a
 * network-source response rule) the real server response beside it
 * (Modified | Original); or, where a live rule would meet the request next
 * time, the body that rule would hand the page (This request | Next
 * request). The rendering lives in the shared {@link PreviewPane}; this
 * component decides single-pane vs split and classifies each side.
 */
export default function PreviewView({
  row,
  bodyOnDemand,
  noticeLinks,
  buildOverrideDraft,
  firedResponseRule,
  pendingOverride,
  pendingLinks,
  mockAction,
}: PreviewViewProps) {
  const t = useT();
  const labels = useMemo(() => overrideLabels(t), [t]);
  const rulePopover = useRulePopover();
  const lc = row.lifecycle;
  const [swapped, setSwapped] = useState(false);
  const har = currentHarEntry(lc);
  const mime = responseReadingMime(lc);
  const size = lifecycleTransferredBytes(lc) ?? har?.response?.content?.size ?? 0;
  const servedState = useMemo(() => classifyBodyState(lc, bodyOnDemand), [lc, bodyOnDemand]);
  const original = lc.responseOverride?.original;
  const pending = original ? null : (pendingOverride ?? null);
  // The override CTA is a rule scaffold, not a mirror of the captured response
  // — it shows in every state (even no-body ones). Same dispatch as the
  // Response tab: a response rule that fired, or one that would on the next
  // request, gets edited in place; otherwise the create popover opens seeded
  // from the capture.
  const ruleToEdit = firedResponseRule ?? pending?.rule ?? null;
  const overrideButton = ruleToEdit ? (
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
  ) : null;
  // What the bar offers of this response: a rule made of it, then a route of a mock made of it.
  const actions =
    overrideButton || mockAction ? (
      <>
        {overrideButton}
        {mockAction}
      </>
    ) : null;

  const servedPane = (
    <PreviewPane state={servedState} mime={mime} size={size} action={actions} noticeLinks={noticeLinks} />
  );

  // Two-sided: modified leads by default, and the swap-sides control rides
  // the caption row next to the titles it flips (same as the Response tab).
  if (original) {
    const originalMime = snapshotMime(original) || mime;
    const headerAction = <SwapSidesButton onSwap={() => setSwapped((s) => !s)} />;
    const originalPane = <PreviewPane state={classifyResponseSnapshot(original)} mime={originalMime} size={size} />;
    return swapped ? (
      <SplitBodyView
        startLabel={labels.responseOriginal}
        start={originalPane}
        endLabel={labels.responseModified}
        end={servedPane}
        headerAction={headerAction}
      />
    ) : (
      <SplitBodyView
        startLabel={labels.responseModified}
        start={servedPane}
        endLabel={labels.responseOriginal}
        end={originalPane}
        headerAction={headerAction}
      />
    );
  }

  // Ahead of time: the request leads, the next one stands beside it.
  if (pending) {
    const headerAction = <SwapSidesButton onSwap={() => setSwapped((s) => !s)} />;
    const nextPane =
      pending.body.kind === 'fixed' ? (
        <PreviewPane state={pending.body.state} mime={pending.body.mime || mime} size={pending.body.size} />
      ) : (
        <PendingScriptBody />
      );
    return (
      <div className="dt-body-dual">
        <PendingOverrideLine ruleName={pending.rule.name} links={pendingLinks} />
        {swapped ? (
          <SplitBodyView
            startLabel={labels.responseNextRequest}
            start={nextPane}
            endLabel={labels.responseThisRequest}
            end={servedPane}
            headerAction={headerAction}
          />
        ) : (
          <SplitBodyView
            startLabel={labels.responseThisRequest}
            start={servedPane}
            endLabel={labels.responseNextRequest}
            end={nextPane}
            headerAction={headerAction}
          />
        )}
      </div>
    );
  }

  return servedPane;
}
