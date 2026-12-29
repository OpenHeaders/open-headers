/**
 * "Add to Mock" in the bar under a response's body, after "Override
 * Response" (the mocks plan — the bridges): the call shown and the answer
 * the server gave it, made a route of a mock of the workspace the panel
 * shows. A mock is no rule, so the button wears the API Requests' "api"
 * mark.
 *
 * A press opens the workbench's own small pick. After an Add the message
 * leads to the mock's tab in the workbench, where Start is.
 *
 * On a row that is no call and its answer the button stays, drawn off,
 * and says why on hover. Where the person may not make a mock it is not
 * drawn.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useActiveWorkspaceId } from '@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId';
import { openWorkspace } from '@openheaders/ui/shared/workspace-intent';
import AddToMockPick from '@openheaders/ui/workbench/components/mock/AddToMockPick';
import { useMemo } from 'react';
import { type ObservedBody, type ObservedExchangeRefusal, observedExchange } from '../../data/mock-exchange';
import { usePanelOffers } from '../../offers/PanelOffersContext';

const REFUSAL_KEY: Record<ObservedExchangeRefusal, MessageKey> = {
  preflight: 'panel.inspector.addToMock.refused.preflight',
  websocket: 'panel.inspector.addToMock.refused.websocket',
  'event-stream': 'panel.inspector.addToMock.refused.eventStream',
  'rule-answered': 'panel.inspector.addToMock.refused.ruleAnswered',
  'no-answer': 'panel.inspector.addToMock.refused.noAnswer',
  'not-modified': 'panel.inspector.addToMock.refused.notModified',
  status: 'workbench.editors.mock.fromExchange.refusedStatus',
  path: 'workbench.editors.mock.fromExchange.refusedPath',
};

/** What is said of a body that was not handed over whole; a body carried needs no word. */
const BODY_NOTE_KEY: Record<Exclude<ObservedBody, 'carried'>, MessageKey> = {
  'not-text': 'workbench.editors.mock.fromExchange.bodyLeftOut',
  'not-kept': 'panel.inspector.addToMock.bodyNotKept',
  'so-far': 'panel.inspector.addToMock.bodySoFar',
};

const BUTTON_CLASS = 'dt-btn dt-btn--api dt-body-override-cta';

interface AddToMockActionProps {
  lifecycle: RequestLifecycle;
  /** Whether a body the row does not hold can still be asked for. */
  bodyOnDemand: boolean;
}

export default function AddToMockAction({ lifecycle, bodyOnDemand }: AddToMockActionProps) {
  const t = useT();
  const workspaceId = useActiveWorkspaceId();
  const { addToMock: mayAdd } = usePanelOffers();
  const result = useMemo(() => observedExchange(lifecycle, bodyOnDemand), [lifecycle, bodyOnDemand]);

  if (!mayAdd) return null;

  const label = t('workbench.editors.mock.fromExchange.button');
  if (!result.ok) {
    return (
      <button
        type="button"
        className={BUTTON_CLASS}
        disabled
        title={t(REFUSAL_KEY[result.reason])}
        data-testid="add-to-mock"
        data-refused={result.reason}
      >
        {label}
      </button>
    );
  }

  const { exchange, newMockName, secretHeadersLeftOut, body } = result.observed;
  return (
    <AddToMockPick
      workspaceId={workspaceId}
      surfaceId="devpanel"
      mayAdd={mayAdd}
      exchange={exchange}
      newMockName={newMockName}
      notes={body === 'carried' ? [] : [t(BODY_NOTE_KEY[body])]}
      headersLeftOut={secretHeadersLeftOut}
      placement="topLeft"
      onOpenMock={(uid, _name, _autoRename, routeUid) =>
        void openWorkspace(
          { kind: 'open-mock', uid, ...(routeUid !== undefined ? { routeUid } : {}) },
          'devpanel',
          workspaceId !== null ? { workspaceId } : undefined,
        )
      }
    >
      {(open) => (
        <button
          type="button"
          className={BUTTON_CLASS}
          title={open ? undefined : t('panel.inspector.addToMock.title')}
          data-testid="add-to-mock"
        >
          {label}
        </button>
      )}
    </AddToMockPick>
  );
}
