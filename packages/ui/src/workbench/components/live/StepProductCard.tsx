/**
 * StepProductCard — the last card of a step's panel (the workflows
 * redesign, Step panel): what the step produced in the run this page
 * last saw. A call opens to its exchange, a send to its message and the
 * reply, a wait to the messages of its window. The card is there only
 * for a step whose run named something to show; while that is on its
 * way, or once the page no longer keeps it, the card says so in a line.
 *
 * The viewers are loaded when a card first holds one: the workflow
 * editor carries neither the response viewer nor the code editor.
 */

import type { StepProduct } from '@openheaders/core/live';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { lazy, Suspense } from 'react';
import type { KeptProductState } from '../../data/workflow-run-store';
import type { RunStepAction } from './run-display';
import WorkflowCard from './WorkflowCard';
import { type WorkflowSection, workflowSectionInfo } from './workflow-section-info';

const WorkflowRunResponse = lazy(() => import('./WorkflowRunResponse'));
const WorkflowRunMessage = lazy(() => import('./WorkflowRunMessage'));

/** What the card holds: a call's exchange, a send's message, the messages of a wait's window. */
type ProductFace = 'response' | 'sent' | 'window';

const FACE_SECTION: Record<ProductFace, WorkflowSection> = {
  response: 'response',
  sent: 'sent',
  window: 'messages',
};

const FACE_GONE = {
  response: 'workbench.editors.live.run.pane.gone',
  sent: 'workbench.editors.live.run.pane.goneMessages',
  window: 'workbench.editors.live.run.pane.goneMessages',
} as const;

/** The product says what it is; until it is here, the step's action does. */
function faceOf(product: StepProduct | null, action: RunStepAction | undefined): ProductFace {
  if (product !== null) {
    if (product.kind === 'response') return 'response';
    return product.window !== undefined ? 'window' : 'sent';
  }
  if (action === 'call') return 'response';
  return action === 'send' ? 'sent' : 'window';
}

interface Props {
  /** The step's id in the run. */
  stepId: string;
  action: RunStepAction | undefined;
  /** Where the step's product stands on this page. */
  state: KeptProductState;
  product: StepProduct | null;
  /** The step whose start opened a wait's window. */
  trigger?: string;
}

const StepProductCard: React.FC<Props> = ({ stepId, action, state, product, trigger }) => {
  const t = useT();
  const face = faceOf(product, action);
  const info = workflowSectionInfo(t, FACE_SECTION[face]);
  return (
    <WorkflowCard testId="wf-step-product" title={info.title} info={info} fold={{ id: FACE_SECTION[face] }}>
      {product !== null ? (
        <div
          className={
            product.kind === 'response' ? 'oh-wf-card-product oh-wf-card-product--response' : 'oh-wf-card-product'
          }
          data-testid="wf-run-product"
          data-step={stepId}
        >
          <Suspense fallback={null}>
            {product.kind === 'response' ? (
              <WorkflowRunResponse snapshot={product.snapshot} />
            ) : (
              <WorkflowRunMessage product={product} trigger={trigger} />
            )}
          </Suspense>
        </div>
      ) : (
        <div className="oh-wf-card-note" data-testid="wf-run-product" data-step={stepId}>
          {t(state === 'asked' ? 'workbench.editors.live.status.loading' : FACE_GONE[face])}
        </div>
      )}
    </WorkflowCard>
  );
};

export default StepProductCard;
