/**
 * The window a press on a spec's "Add to Mock" opens (the mocks plan —
 * the bridges): a mock of the workspace or a new one, and under it every
 * operation of the spec as the route it makes, a tick a route.
 *
 * A row says everything of its route: its method and path, each answer
 * it gets by status and name, and which body was made from a schema. A
 * route the mock already holds is left as it stands and says so on its
 * row; an operation that makes no route stays on its row with the
 * reason. One Add writes the ticked routes in one go.
 *
 * The SAVED text is read, as the collection's window reads it. Nothing
 * is written for who may not make a mock and write its routes: the
 * opener asks, and hands the answer in.
 */

import { OpenApiParseError, openApiSpecOperations } from '@openheaders/core/import';
import { planSpecRoutes, type SpecOperation, type SpecRoutePlan } from '@openheaders/core/mock';
import { generateUid } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { applyMockAddRoutes } from '@openheaders/ui/shared/sync/mock-write-client';
import { Alert, App, Button, Checkbox, Input, Modal, Select, Typography, theme } from 'antd';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { methodTag } from '../sidebar/icons';

const { Text } = Typography;

/** How long the message stands: it holds the way to the mock, so longer than a plain word. */
const SAID_SECONDS = 6;

/** The chooser's value for a mock that is not made yet. */
const NEW_MOCK = '';

const LIST_HEIGHT = 300;
const ROW_HEIGHT = 27;

interface AddSpecToMockModalProps {
  open: boolean;
  workspaceId: string | null;
  /** The spec's name: what a new mock is called until the person writes another. */
  specName: string;
  /** Saved canonical root-file source — never the live editor buffer. */
  content: string;
  /** The editor buffer has unsaved changes — the window says it reads the saved document. */
  editorDirty: boolean;
  /** Whether the person may make a mock and write its routes. */
  mayAdd: boolean;
  onCancel: () => void;
  /** Show the mock's tab at a route; absent where this surface opens none. */
  onOpenMock?: (uid: string, name: string, autoRename?: boolean, routeUid?: string) => void;
}

type Read = { ok: true; operations: SpecOperation[] } | { ok: false; message: string };

const AddSpecToMockModal: React.FC<AddSpecToMockModalProps> = ({
  open,
  workspaceId,
  specName,
  content,
  editorDirty,
  mayAdd,
  onCancel,
  onOpenMock,
}) => {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const t = useT();
  const mocks = useMocks(workspaceId);
  const [picked, setPicked] = useState<string | null>(null);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [unticked, setUnticked] = useState<ReadonlySet<number>>(new Set());
  const [busy, setBusy] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each opening, and each saved text, starts with every route ticked
  useEffect(() => {
    if (!open) return;
    setPicked(null);
    setTypedName(null);
    setUnticked(new Set());
    setBusy(false);
  }, [open, content]);

  const read = useMemo<Read | null>(() => {
    if (!open) return null;
    try {
      return { ok: true, operations: openApiSpecOperations(content) };
    } catch (err) {
      return { ok: false, message: err instanceof OpenApiParseError ? err.message : String(err) };
    }
  }, [open, content]);

  // The chooser stands on a mock the workspace still holds; else on the first, or on a new one.
  const stands = picked !== null && (picked === NEW_MOCK || mocks.some((mock) => mock.uid === picked));
  const target = stands ? picked : (mocks[0]?.uid ?? NEW_MOCK);
  const mock = target === NEW_MOCK ? undefined : mocks.find((held) => held.uid === target);
  const mockName = target === NEW_MOCK ? (typedName ?? specName).trim() : (mock?.name ?? '');
  const heldRoutes = mock?.routes;

  const plans = useMemo<SpecRoutePlan[]>(
    () => (read?.ok ? planSpecRoutes(heldRoutes ?? [], read.operations, generateUid) : []),
    [read, heldRoutes],
  );
  const added = plans.flatMap((plan, at) => (plan.standing === 'new' && !unticked.has(at) ? [plan] : []));
  const answers = added.reduce((sum, plan) => sum + plan.answers.length, 0);
  const routesCount = t('workbench.editors.mock.fromSpec.routesCount', { count: added.length });
  const canAdd = mayAdd && workspaceId !== null && !busy && added.length > 0 && mockName !== '';

  const add = async (): Promise<void> => {
    if (!canAdd || workspaceId === null) return;
    setBusy(true);
    const result = await applyMockAddRoutes(
      target === NEW_MOCK ? { newMockName: mockName } : { mockUid: target },
      added.map((plan) => plan.route),
      { workspaceId, surfaceId: 'workbench' },
    );
    setBusy(false);
    if (!result.ok) {
      void message.error(t('workbench.editors.mock.fromSpec.failed'));
      return;
    }
    const made = result.mock;
    const fromSchema = added.reduce(
      (sum, plan) => sum + plan.answers.filter((answer) => answer.bodyFrom === 'schema').length,
      0,
    );
    const headersLeftOut = added.reduce((sum, plan) => sum + plan.headersLeftOut, 0);
    const behindLists = added.filter((plan) => plan.behindList).length;
    const lines = [
      t('workbench.editors.mock.fromSpec.added', { name: made.name, routes: routesCount }),
      ...(fromSchema > 0 ? [t('workbench.editors.mock.fromSpec.bodiesFromSchema', { count: fromSchema })] : []),
      ...(headersLeftOut > 0
        ? [t('workbench.editors.mock.fromExchange.headersLeftOut', { count: headersLeftOut })]
        : []),
      ...(behindLists > 0
        ? [t('workbench.editors.mock.fromSpec.behindLists', { name: made.name, count: behindLists })]
        : []),
    ];
    const firstRoute = added[0].route.uid;
    onCancel();
    void message.success({
      content: (
        <span data-testid="add-spec-to-mock-said">
          {lines.join(' ')}
          {onOpenMock !== undefined && (
            <Button
              type="link"
              size="small"
              data-testid="add-spec-to-mock-open"
              onClick={() => onOpenMock(made.uid, made.name, false, firstRoute)}
            >
              {t('workbench.editors.mock.landing.open')}
            </Button>
          )}
        </span>
      ),
      duration: SAID_SECONDS,
    });
  };

  const quiet = (text: string, testid?: string): React.ReactNode => (
    <span style={{ fontSize: 11, color: token.colorTextTertiary, whiteSpace: 'nowrap' }} data-testid={testid}>
      {text}
    </span>
  );

  /** What a row's end says: each answer of a route to add, or why the row adds none. */
  const tail = (plan: SpecRoutePlan): React.ReactNode => {
    if (plan.standing === 'held') return quiet(t('workbench.editors.mock.fromSpec.held', { name: mockName }));
    if (plan.standing === 'left-out') {
      return quiet(
        t(
          plan.reason === 'status'
            ? 'workbench.editors.mock.fromSpec.leftOutStatus'
            : 'workbench.editors.mock.fromSpec.leftOutPath',
        ),
      );
    }
    return (
      <>
        {plan.answers.map((answer, at) => (
          <span key={answer.uid} style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
            {at > 0 && <span style={{ color: token.colorTextTertiary, marginRight: 6 }}>·</span>}
            {answer.name}
            {answer.bodyFrom === 'schema' && (
              <span style={{ color: token.colorTextTertiary }}> {t('workbench.editors.mock.fromSpec.fromSchema')}</span>
            )}
            {answer.bodyFrom === 'unmade' && (
              <span style={{ color: token.colorTextTertiary }}> {t('workbench.editors.mock.fromSpec.bodyUnmade')}</span>
            )}
          </span>
        ))}
        {plan.responsesLeftOut > 0 &&
          quiet(`· ${t('workbench.editors.mock.fromSpec.responsesLeftOut', { count: plan.responsesLeftOut })}`)}
      </>
    );
  };

  const tick = (at: number, ticked: boolean): void =>
    setUnticked((held) => {
      const next = new Set(held);
      if (ticked) next.delete(at);
      else next.add(at);
      return next;
    });

  const rows = plans.map((plan, at) => {
    const takes = plan.standing === 'new';
    return (
      <div
        key={at}
        data-testid="add-spec-to-mock-row"
        data-standing={plan.standing}
        style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: ROW_HEIGHT, padding: '0 23px 0 0' }}
      >
        <Checkbox
          checked={takes && !unticked.has(at)}
          disabled={!takes}
          onChange={(event) => tick(at, event.target.checked)}
          aria-label={`${plan.method} ${plan.path}`}
          style={{ marginRight: 2 }}
        />
        {methodTag(plan.method, !takes)}
        <span
          style={{
            fontFamily: token.fontFamilyCode,
            fontSize: 12,
            whiteSpace: 'nowrap',
            ...(takes ? {} : { color: token.colorTextTertiary }),
          }}
        >
          {plan.path}
        </span>
        <span style={{ flex: 1, minWidth: 8 }} />
        <span
          style={{ display: 'inline-flex', gap: 6, minWidth: 0, overflow: 'hidden' }}
          data-testid="add-spec-to-mock-row-tail"
        >
          {tail(plan)}
        </span>
      </div>
    );
  });

  return (
    <Modal
      open={open}
      title={
        <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.5 }}>
          {t('workbench.editors.mock.fromSpec.title')}
        </span>
      }
      onCancel={onCancel}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={onCancel} size="small" disabled={busy}>
            {t('shared.action.cancel')}
          </Button>
          <Button
            type="primary"
            size="small"
            onClick={() => void add()}
            disabled={!canAdd}
            loading={busy}
            data-testid="add-spec-to-mock-confirm"
          >
            {t('workbench.editors.mock.fromSpec.add', { routes: routesCount })}
          </Button>
        </div>
      }
      width={760}
      destroyOnHidden
      styles={{ body: { maxHeight: '65vh', overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'none' } }}
    >
      <div data-testid="add-spec-to-mock">
        {editorDirty && (
          <Alert
            type="info"
            showIcon
            title={t('workbench.editors.mock.fromSpec.dirtyHint')}
            style={{ marginBottom: 12 }}
          />
        )}
        {read !== null && !read.ok && (
          <Alert
            type="error"
            showIcon
            title={t('workbench.editors.spec.generate.parseFailed')}
            description={read.message}
          />
        )}
        {read?.ok && (
          <>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
              <Text strong style={{ fontSize: 12 }}>
                {t('workbench.editors.mock.fromSpec.mock')}
              </Text>
              <Select
                size="small"
                value={target}
                onChange={setPicked}
                style={{ width: 220 }}
                data-testid="add-spec-to-mock-pick"
                options={[
                  ...mocks.map((held) => ({ value: held.uid, label: held.name })),
                  { value: NEW_MOCK, label: t('workbench.editors.mock.fromExchange.newMock') },
                ]}
              />
              {target === NEW_MOCK && (
                <Input
                  size="small"
                  value={typedName ?? specName}
                  onChange={(event) => setTypedName(event.target.value)}
                  onPressEnter={() => void add()}
                  placeholder={t('workbench.editors.mock.fromExchange.namePlaceholder')}
                  style={{ width: 220 }}
                  data-testid="add-spec-to-mock-name"
                />
              )}
            </div>
            <div
              style={{
                border: `1px solid ${token.colorBorderSecondary}`,
                borderRadius: token.borderRadiusSM,
                background: token.colorFillAlter,
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
              }}
            >
              <div style={{ padding: '6px 12px 4px' }}>
                <div style={{ fontSize: 12, fontWeight: 600 }}>{t('workbench.editors.mock.fromSpec.caption')}</div>
                <div style={{ fontSize: 11, color: token.colorTextSecondary }} data-testid="add-spec-to-mock-counts">
                  {routesCount} · {t('workbench.editors.mock.fromSpec.answersCount', { count: answers })}
                </div>
              </div>
              <div style={{ height: LIST_HEIGHT, overflowY: 'auto', overscrollBehavior: 'none', padding: '0 4px' }}>
                {plans.length === 0 ? (
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', padding: '6px 8px' }}>
                    {t('workbench.editors.mock.fromSpec.empty')}
                  </Text>
                ) : (
                  rows
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

export default AddSpecToMockModal;
