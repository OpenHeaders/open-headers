/**
 * "Add to Mock" (the mocks plan — the bridges): a button on a surface
 * that holds one call and the answer it got, and the small pick a press
 * opens — a mock of the workspace or a new one, the route's line, Add.
 *
 * The route lands whole in one write. Where the mock already answers
 * that method and path the exchange becomes that route's first answer,
 * and the message says so; it says, too, how many headers the answer
 * does not repeat and what else the surface could not hand over.
 *
 * It is drawn for whoever may make a mock and write its routes, and for
 * nobody else.
 */

import { exchangeRouteRefusal, type MockExchange, routePathOfAddress } from '@openheaders/core/mock';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { applyMockAddExchange, type MockExchangeResult } from '@openheaders/ui/shared/sync/mock-write-client';
import { App, Button, Input, Popover, Select, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';

const { Text } = Typography;

/** How long the message stands: it holds the way to the mock, so longer than a plain word. */
const SAID_SECONDS = 6;

/** The pick's value for a mock that is not made yet. */
const NEW_MOCK = '';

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
  notes = [],
  onOpenMock,
}) => {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const t = useT();
  const mocks = useMocks(workspaceId);
  const mayAdd = pressOffered(useHeldActs(workspaceId), 'mock.create');
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  // The pick stands on a mock the workspace still holds; else on the first, or on a new one.
  const stands = picked !== null && (picked === NEW_MOCK || mocks.some((mock) => mock.uid === picked));
  const target = stands ? picked : (mocks[0]?.uid ?? NEW_MOCK);
  const mockName = (name ?? newMockName).trim();
  const route = `${exchange.method.toUpperCase()} ${routePathOfAddress(exchange.address) ?? ''}`;

  const said = (result: Extract<MockExchangeResult, { ok: true }>): React.ReactNode => {
    const { mock, write } = result;
    const lines = [
      write.kind === 'new-answer'
        ? t('workbench.editors.mock.fromExchange.addedAnswer', { route, name: mock.name })
        : t('workbench.editors.mock.fromExchange.addedRoute', { route, name: mock.name }),
      ...(write.behindList ? [t('workbench.editors.mock.fromExchange.behindList', { route, name: mock.name })] : []),
      ...(write.headersLeftOut > 0
        ? [t('workbench.editors.mock.fromExchange.headersLeftOut', { count: write.headersLeftOut })]
        : []),
      ...notes,
    ];
    return (
      <span data-testid="add-to-mock-said" data-kind={write.kind}>
        {lines.join(' ')}
        {onOpenMock !== undefined && (
          <Button
            type="link"
            size="small"
            data-testid="add-to-mock-open"
            onClick={() => onOpenMock(mock.uid, mock.name, false, write.route.uid)}
          >
            {t('workbench.editors.mock.landing.open')}
          </Button>
        )}
      </span>
    );
  };

  const add = async (): Promise<void> => {
    if (workspaceId === null || busy) return;
    setBusy(true);
    const result = await applyMockAddExchange(
      target === NEW_MOCK ? { newMockName: mockName } : { mockUid: target },
      exchange,
      { workspaceId, surfaceId: 'workbench' },
    );
    setBusy(false);
    if (!result.ok) {
      void message.error(t('workbench.editors.mock.fromExchange.failed'));
      return;
    }
    setOpen(false);
    void message.success({ content: said(result), duration: SAID_SECONDS });
  };

  const pick = (
    <div data-testid="add-to-mock-card" style={{ width: 280, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Text data-testid="add-to-mock-route" style={{ fontSize: 12, fontFamily: token.fontFamilyCode }}>
        {route} → {exchange.status}
      </Text>
      <Select
        size="small"
        value={target}
        onChange={setPicked}
        data-testid="add-to-mock-pick"
        options={[
          ...mocks.map((mock) => ({ value: mock.uid, label: mock.name })),
          { value: NEW_MOCK, label: t('workbench.editors.mock.fromExchange.newMock') },
        ]}
      />
      {target === NEW_MOCK && (
        <Input
          size="small"
          value={name ?? newMockName}
          onChange={(event) => setName(event.target.value)}
          onPressEnter={() => void add()}
          placeholder={t('workbench.editors.mock.fromExchange.namePlaceholder')}
          data-testid="add-to-mock-name"
        />
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          size="small"
          type="primary"
          loading={busy}
          disabled={target === NEW_MOCK && mockName === ''}
          onClick={() => void add()}
          data-testid="add-to-mock-confirm"
        >
          {t('workbench.editors.mock.fromExchange.add')}
        </Button>
      </div>
    </div>
  );

  return (
    <Popover trigger="click" placement="bottomRight" open={open} onOpenChange={setOpen} content={pick}>
      <Tooltip title={open ? undefined : title} placement="bottom">
        <Button size="small" data-testid="add-to-mock">
          {t('workbench.editors.mock.fromExchange.button')}
        </Button>
      </Tooltip>
    </Popover>
  );
};

export default AddToMockButton;
