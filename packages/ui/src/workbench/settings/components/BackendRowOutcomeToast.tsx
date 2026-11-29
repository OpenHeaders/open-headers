/**
 * The row in progress, as the workbench shell keeps it company. Always
 * mounted, draws nothing:
 *
 *   - hands the flow this surface's re-pin onto the workspace a first
 *     join adopts, which only a component under the workbench's
 *     providers can reach;
 *   - says what became of a row while the Sync page was not on screen —
 *     Settings closed, or another of its pages open: a landing, with
 *     what it brought, that the sign-in was made again or that the
 *     connection is up at its new address, or the way a try ended. With the page on screen the row says it itself and
 *     nothing is toasted.
 */

import { getBackend } from '@openheaders/core/backends';
import type { ProvidingBackendKind } from '@openheaders/core/identity';
import { App as AntApp } from 'antd';
import { useEffect, useRef } from 'react';
import { getActiveExtensionWorkspaceSyncMirror } from '@openheaders/ui/context';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { backendPlace, urlHost } from '../../../shared/backend';
import { getCurrentHost } from '../../../shared/host-vocabulary';
import { useIdentitySnapshot } from '../../../shared/hooks/useIdentitySnapshot';
import { useSurfaceWorkspaceAdopt } from '../../hooks/SurfaceWorkspaceAdoptContext';
import { rowEndingCopy } from './backend-row-endings';
import {
  getRowInProgress,
  isRowSurfaceMounted,
  type RowLanding,
  type RowOutcome,
  setRowSurfaceAdopt,
  subscribeRowOutcomes,
} from './backend-row-in-progress';
import { landedPlace } from './backend-row-landing';

/** A landing or an ending the person did not watch stays long enough to be read on the way back. */
const TOAST_SECONDS = 6;

/** A landing nobody watched, by how the row was made and what its place is. */
function landedSentence(
  landing: RowLanding,
  kind: ProvidingBackendKind,
  place: string,
  workspaces: number,
  t: Translate,
): string {
  if (landing.made === 'moved') return t('workbench.settings.backendPane.signInRow.change.saved');
  if (kind === 'desktop-app') return t('workbench.settings.backendPane.signInRow.desktop.toast.connected');
  if (landing.made === 'repaired') return t('workbench.settings.backendPane.signInRow.toast.signedInAgain', { place });
  return workspaces === 0
    ? t('workbench.settings.backendPane.signInRow.toast.connectedNone', { place })
    : t('workbench.settings.backendPane.signInRow.toast.connected', { place, count: workspaces });
}

export default function BackendRowOutcomeToast(): null {
  const { message } = AntApp.useApp();
  const t = useT();
  const adopt = useSurfaceWorkspaceAdopt();
  const identity = useIdentitySnapshot();
  const identityRef = useRef(identity);
  identityRef.current = identity;

  useEffect(() => {
    setRowSurfaceAdopt(adopt);
    return () => setRowSurfaceAdopt(null);
  }, [adopt]);

  useEffect(() => {
    const say = (outcome: RowOutcome): void => {
      if (isRowSurfaceMounted()) return;
      const host = getCurrentHost();
      if (outcome.kind === 'ended') {
        const copy = rowEndingCopy(outcome.ending, host);
        const row = getRowInProgress().row;
        const address = row !== null && 'check' in row && 'url' in row.check ? urlHost(row.check.url) : '';
        message[copy.tone]({ content: t(copy.title, { host: address }), duration: TOAST_SECONDS });
        return;
      }
      const record = getBackend(outcome.landing.backendId);
      if (record === null) return;
      const mirror = getActiveExtensionWorkspaceSyncMirror();
      const landed = landedPlace(
        record.id,
        identityRef.current,
        mirror.liveWorkspaces(),
        mirror.liveActiveWorkspaceId(),
      );
      // The desktop app is said as a place, never as its address.
      const place = backendPlace(host, record, landed.orgNames);
      const name = place.name ?? t('workbench.settings.backendPane.connections.place.desktopApp');
      if (!outcome.landing.joined) {
        message.warning({
          content: t('workbench.settings.backendPane.enable.orgNotJoined', { label: name }),
          duration: TOAST_SECONDS,
        });
        return;
      }
      message.success({
        content: landedSentence(outcome.landing, place.kind, name, landed.workspaces, t),
        duration: TOAST_SECONDS,
      });
    };
    return subscribeRowOutcomes(say);
  }, [message, t]);

  return null;
}
