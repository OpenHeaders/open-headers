/**
 * The small pick a press on "Add to Mock" opens (the mocks plan — the
 * bridges): a mock of the workspace or a new one, the route's line, Add.
 * The surface that holds the call and its answer draws the control the
 * pick opens at; the pick holds what is the same on every surface.
 *
 * The route lands whole in one write. Where the mock already answers
 * that method and path the exchange becomes that route's first answer,
 * and the message says so; it says, too, how many headers the answer
 * does not repeat and what else the surface could not hand over.
 *
 * Nothing is written for who may not make a mock and write its routes:
 * the surface asks, and hands the answer in.
 */

import { type MockExchange, routePathOfAddress } from '@openheaders/core/mock';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import {
  applyMockAddExchange,
  type MockExchangeResult,
  type MockWriteOptions,
} from '@openheaders/ui/shared/sync/mock-write-client';
import { App, Button, Input, Popover, Select, Typography, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';

const { Text } = Typography;

/** How long the message stands: it holds the way to the mock, so longer than a plain word. */
const SAID_SECONDS = 6;

/** The pick's value for a mock that is not made yet. */
const NEW_MOCK = '';

interface AddToMockPickProps {
  workspaceId: string | null;
  /** The surface the write is made from. */
  surfaceId: MockWriteOptions['surfaceId'];
  /** Whether the person may make a mock and write its routes. */
  mayAdd: boolean;
  /** The exchange as the surface holds it now. */
  exchange: MockExchange;
  /** What a new mock is called until the person writes another name. */
  newMockName: string;
  /** What the surface could not hand over — said after an Add, each a sentence. */
  notes?: readonly string[];
  /** Headers the surface left out itself, counted with the ones an answer does not repeat. */
  headersLeftOut?: number;
  /** Show the mock's tab at a route; absent where this surface opens none. */
  onOpenMock?: (uid: string, name: string, autoRename?: boolean, routeUid?: string) => void;
  /** Where the pick opens, from the control. */
  placement?: 'bottomRight' | 'topLeft';
  /** The control a press on opens the pick, drawn by the surface; it is told while the pick stands open. */
  children: (open: boolean) => React.ReactElement;
}

const AddToMockPick: React.FC<AddToMockPickProps> = ({
  workspaceId,
  surfaceId,
  mayAdd,
  exchange,
  newMockName,
  notes = [],
  headersLeftOut = 0,
  onOpenMock,
  placement = 'bottomRight',
  children,
}) => {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const t = useT();
  const mocks = useMocks(workspaceId);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The pick stands on a mock the workspace still holds; else on the first, or on a new one.
  const stands = picked !== null && (picked === NEW_MOCK || mocks.some((mock) => mock.uid === picked));
  const target = stands ? picked : (mocks[0]?.uid ?? NEW_MOCK);
  const mockName = (name ?? newMockName).trim();
  const route = `${exchange.method.toUpperCase()} ${routePathOfAddress(exchange.address) ?? ''}`;

  const said = (result: Extract<MockExchangeResult, { ok: true }>): React.ReactNode => {
    const { mock, write } = result;
    const leftOut = write.headersLeftOut + headersLeftOut;
    const lines = [
      write.kind === 'new-answer'
        ? t('workbench.editors.mock.fromExchange.addedAnswer', { route, name: mock.name })
        : t('workbench.editors.mock.fromExchange.addedRoute', { route, name: mock.name }),
      ...(write.behindList ? [t('workbench.editors.mock.fromExchange.behindList', { route, name: mock.name })] : []),
      ...(leftOut > 0 ? [t('workbench.editors.mock.fromExchange.headersLeftOut', { count: leftOut })] : []),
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
    if (!mayAdd || workspaceId === null || busy) return;
    setBusy(true);
    const result = await applyMockAddExchange(
      target === NEW_MOCK ? { newMockName: mockName } : { mockUid: target },
      exchange,
      { workspaceId, surfaceId },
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
    <Popover trigger="click" placement={placement} open={open} onOpenChange={setOpen} content={pick}>
      {children(open)}
    </Popover>
  );
};

export default AddToMockPick;
