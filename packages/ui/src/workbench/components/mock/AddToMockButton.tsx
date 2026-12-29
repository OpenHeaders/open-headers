/**
 * "Add to Mock" (the mocks plan — the bridges): a button on a workbench
 * surface that holds one call and the answer it got. A press opens the
 * small pick — a mock of the workspace or a new one, the route's line,
 * Add.
 *
 * It is drawn for whoever may make a mock and write its routes, and for
 * nobody else.
 */

import { exchangeRouteRefusal, type MockExchange } from '@openheaders/core/mock';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { Button, Tooltip } from 'antd';
import type React from 'react';
import AddToMockPick from './AddToMockPick';

interface AddToMockButtonProps {
  workspaceId: string | null;
  /** The exchange as the surface holds it now. */
  exchange: MockExchange;
  /** What a new mock is called until the person writes another name. */
  newMockName: string;
  /** What the button does, said on hover. */
  title: string;
  /** What the surface could not hand over — said after an Add, each a sentence. */
  notes?: readonly string[];
  /** Show the mock's tab at a route; absent where this surface opens none. */
  onOpenMock?: (uid: string, name: string, autoRename?: boolean, routeUid?: string) => void;
}

const AddToMockButton: React.FC<AddToMockButtonProps> = ({
  workspaceId,
  exchange,
  newMockName,
  title,
  notes,
  onOpenMock,
}) => {
  const t = useT();
  const mayAdd = pressOffered(useHeldActs(workspaceId), 'mock.create');

  if (!mayAdd) return null;

  const refusal = exchangeRouteRefusal(exchange);
  if (refusal !== null) {
    const why =
      refusal === 'status'
        ? t('workbench.editors.mock.fromExchange.refusedStatus')
        : t('workbench.editors.mock.fromExchange.refusedPath');
    return (
      <Tooltip title={why} placement="bottom">
        <Button size="small" disabled data-testid="add-to-mock" data-refused={refusal}>
          {t('workbench.editors.mock.fromExchange.button')}
        </Button>
      </Tooltip>
    );
  }

  return (
    <AddToMockPick
      workspaceId={workspaceId}
      surfaceId="workbench"
      mayAdd={mayAdd}
      exchange={exchange}
      newMockName={newMockName}
      notes={notes}
      onOpenMock={onOpenMock}
    >
      {(open) => (
        <Tooltip title={open ? undefined : title} placement="bottom">
          <Button size="small" data-testid="add-to-mock">
            {t('workbench.editors.mock.fromExchange.button')}
          </Button>
        </Tooltip>
      )}
    </AddToMockPick>
  );
};

export default AddToMockButton;
