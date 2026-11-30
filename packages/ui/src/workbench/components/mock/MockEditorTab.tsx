/**
 * MockEditorTab — a mock's tab: the editor of what the mock answers.
 * The header names the mock and shows the reference a request names it
 * by — the saved key's, the one that names it now; the Routes tab holds
 * its routes and their answers, the Settings tab its key and its port.
 * Nothing here starts a mock.
 *
 * The tab edits a draft and saves it whole in one batch
 * (`applyMockSave`). The draft is held against what was saved when its
 * edits began: what another surface saves meanwhile reaches every field
 * and route the draft left alone (`rebaseDraft`), and a save writes
 * only what the draft changed — so two surfaces on two routes keep
 * both, and two on one route keep the later save. A save is held back
 * over a key or a port that does not read: the write would be refused
 * whole.
 */

import { mockReference } from '@openheaders/core/mock';
import { canonicalJson, MOCK_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Mock, MockRoute } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider, PresenceBadge, useLocalInstanceId } from '@openheaders/ui/shared/awareness';
import { useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { applyMockSave } from '@openheaders/ui/shared/sync/mock-write-client';
import { App, Empty, Tabs, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toneDot } from '../request-editor/request-tab-items';
import EditorHeader from '../shell/EditorHeader';
import { mockDot } from '../sidebar/icons';
import MockRoutesTab from './MockRoutesTab';
import MockSettingsTab from './MockSettingsTab';
import {
  draftFingerprint,
  draftFromMock,
  firstInvalidMockSetting,
  type MockDraft,
  type MockSettings,
  rebaseDraft,
} from './mock-draft';

type MockTabKey = 'routes' | 'settings';

interface MockEditorTabProps {
  mockUid: string;
  workspaceId: string | null;
  /** The route the Routes tab shows — the tab's own record of it. */
  routeUid?: string;
  onSelectRoute?: (routeUid: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

const signatureOf = (mock: Mock): string => draftFingerprint(draftFromMock(mock));

const MockEditorTab: React.FC<MockEditorTabProps> = ({
  mockUid,
  workspaceId,
  routeUid,
  onSelectRoute,
  onDirtyChange,
  registerSaveRef,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { message } = App.useApp();
  const localInstanceId = useLocalInstanceId();
  const mocks = useMocks(workspaceId);
  const mock = mocks.find((held) => held.uid === mockUid) ?? null;

  // The route shown is the tab's record where a tab keeps one, else this mount's own.
  const [pickedUid, setPickedUid] = useState<string | undefined>(routeUid);
  const [tabKey, setTabKey] = useState<MockTabKey>('routes');
  // A route named from outside — its row in the sidebar — is shown on the Routes tab.
  const [namedUid, setNamedUid] = useState(routeUid);
  if (routeUid !== namedUid) {
    setNamedUid(routeUid);
    setTabKey('routes');
  }
  const [draft, setDraft] = useState<MockDraft | null>(() => (mock ? draftFromMock(mock) : null));
  // What the draft is held against: the mock as saved when the draft last met it.
  const baseRef = useRef<MockDraft | null>(null);
  const formFingerprint = useMemo(() => (draft ? draftFingerprint(draft) : ''), [draft]);

  const { isDirty } = useReprime<Mock>({
    liveEntity: mock,
    scope: { entityType: MOCK_ENTITY_TYPE, entityId: mock?.uid ?? null },
    enabled: mock !== null,
    formFingerprint,
    signature: signatureOf,
    populate: (saved) => setDraft(draftFromMock(saved)),
    onPrimed: (saved) => {
      baseRef.current = draftFromMock(saved);
    },
  });

  // Another surface saved while this draft holds edits: the draft takes
  // what it left alone, and is held against the mock as it now stands.
  useEffect(() => {
    if (mock === null) return;
    const saved = draftFromMock(mock);
    const base = baseRef.current;
    baseRef.current = saved;
    if (base === null || draftFingerprint(base) === draftFingerprint(saved)) return;
    setDraft((current) => (current === null ? current : rebaseDraft(base, current, saved)));
  }, [mock]);

  const handleSave = useCallback(async () => {
    if (mock === null || draft === null || workspaceId === null) return;
    const invalid = firstInvalidMockSetting(draft);
    if (invalid !== null) {
      message.error(
        t('workbench.editors.request.toast.invalidSetting', {
          label: t(invalid === 'key' ? 'workbench.editors.mock.key' : 'workbench.editors.mock.port'),
        }),
      );
      return;
    }
    const result = await applyMockSave(mock.uid, baseRef.current ?? draftFromMock(mock), draft, {
      workspaceId,
      surfaceId: 'workbench',
    });
    if (result.ok) return;
    message.error(
      result.reason === 'not-found'
        ? t('workbench.editors.mock.deletedElsewhere')
        : t('workbench.editors.mock.saveFailed'),
    );
  }, [mock, draft, workspaceId, message, t]);
  const handleSaveSync = useCallback(() => void handleSave(), [handleSave]);

  const shell = useEditorShell({
    entityType: MOCK_ENTITY_TYPE,
    entityId: mock?.uid ?? null,
    isDirty,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });

  const savedRoutes = mock?.routes;
  const draftRoutes = draft?.routes;
  const routesUnsaved = useMemo(
    () =>
      savedRoutes !== undefined && draftRoutes !== undefined && canonicalJson(savedRoutes) !== canonicalJson(draftRoutes),
    [savedRoutes, draftRoutes],
  );

  if (mock === null) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('workbench.editors.mock.notFound')} />
      </div>
    );
  }
  if (draft === null) return null;

  const setRoutes = (routes: MockRoute[]) => setDraft((current) => (current === null ? current : { ...current, routes }));
  const setSettings = (patch: Partial<MockSettings>) =>
    setDraft((current) => (current === null ? current : { ...current, ...patch }));
  const settingsUnsaved = draft.key !== mock.key || draft.port !== mock.port;

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <div
        className="oh-mock-editor"
        style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
        data-testid="mock-editor"
      >
        <EditorHeader
          title={
            <>
              {mockDot()}
              <Typography.Text strong style={{ fontSize: 13 }}>
                {mock.name}
              </Typography.Text>
              <PresenceBadge entityType={MOCK_ENTITY_TYPE} entityId={mock.uid} excludeInstanceId={localInstanceId} />
              <Typography.Text
                copyable
                style={{ fontSize: 12, fontFamily: token.fontFamilyCode }}
                data-testid="mock-editor-reference"
              >
                {mockReference(mock.key)}
              </Typography.Text>
            </>
          }
          shell={shell.headerProps}
        />
        <Tabs
          className="oh-mock-tabs"
          size="small"
          activeKey={tabKey}
          onChange={(key) => setTabKey(key === 'settings' ? 'settings' : 'routes')}
          items={[
            {
              key: 'routes',
              label: (
                <span data-testid="mock-tab-routes">
                  {t('workbench.editors.mock.routes.title')}
                  {toneDot(false, routesUnsaved, false)}
                </span>
              ),
            },
            {
              key: 'settings',
              label: (
                <span data-testid="mock-tab-settings">
                  {t('workbench.editors.mock.settings.title')}
                  {toneDot(false, settingsUnsaved, false)}
                </span>
              ),
            },
          ]}
        />
        {tabKey === 'routes' ? (
          <MockRoutesTab
            routes={draft.routes}
            onChange={setRoutes}
            selectedUid={routeUid ?? pickedUid}
            onSelect={(uid) => {
              setPickedUid(uid);
              onSelectRoute?.(uid);
            }}
          />
        ) : (
          <MockSettingsTab mockUid={mock.uid} mocks={mocks} value={draft} saved={mock} onChange={setSettings} />
        )}
      </div>
    </EntityScopeProvider>
  );
};

export default MockEditorTab;
