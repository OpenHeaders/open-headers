/**
 * GrpcRequestEditorTab — the `grpc-edit` tab body: resolves the tab's
 * uid to the live GrpcRequest and mounts the editor over it, or the
 * not-found panel when the request is gone (deleted, or the outgoing
 * workspace's tab rendering against the incoming workspace's data for
 * the frame before the tab session resyncs). The editor takes the
 * entity, so its hook chain never forks on absence.
 *
 * A request no collection holds yet is the tab's own
 * (`unsaved-request.ts`): the SAME editor mounts over it, and goes on
 * over the workspace's once Save has written it — nothing remounts, so
 * what the editor holds (an open stream, a result) outlives the Save.
 */

import type { GrpcRequest } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import type React from 'react';
import { useEffect, useMemo } from 'react';
import EditorNotFound from '../shared/EditorNotFound';
import GrpcRequestEditor, { type GrpcRequestEditorProps } from './GrpcRequestEditor';

interface GrpcRequestEditorTabProps extends Omit<GrpcRequestEditorProps, 'entity'> {
  grpcRequestUid: string;
  /** The request as its tab holds it while no collection does. */
  unsavedRequest?: GrpcRequest;
  /** The workspace holds the tab's request now: the tab lets go of its own. */
  onSaved?: () => void;
}

const GrpcRequestEditorTab: React.FC<GrpcRequestEditorTabProps> = ({
  grpcRequestUid,
  unsavedRequest,
  onSaved,
  onSaveUnsaved,
  maySaveResponse,
  ...editorProps
}) => {
  const t = useT();
  const { grpcRequests } = useRequests();
  const saved = useMemo(
    () => grpcRequests.find((r) => r.uid === grpcRequestUid) ?? null,
    [grpcRequests, grpcRequestUid],
  );
  const heldByTab = unsavedRequest !== undefined;
  useEffect(() => {
    if (saved !== null && heldByTab) onSaved?.();
  }, [saved, heldByTab, onSaved]);
  const entity = saved ?? unsavedRequest ?? null;
  if (entity === null) return <EditorNotFound message={t('workbench.editors.grpc.notFound')} />;
  // A saved response hangs under a saved request: none is offered before the first Save.
  return (
    <GrpcRequestEditor
      entity={entity}
      maySaveResponse={saved !== null && maySaveResponse}
      {...(saved === null && onSaveUnsaved !== undefined ? { onSaveUnsaved } : {})}
      {...editorProps}
    />
  );
};

export default GrpcRequestEditorTab;
