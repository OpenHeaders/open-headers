/**
 * Test fixture — the smallest editor a tab mounts: the shell's hook and
 * the shared header over a body, inside what the workbench gives every
 * tab (the app frame, the surface's identity, the workspace it shows).
 *
 * Its draft always reads as changed, so a Save that is offered is one
 * that can be pressed.
 */

// EditorHeader reads `keyboard.save` via useShortcutLabel; the registry
// is populated by importing the schema barrel for its side effects.
import '@openheaders/ui/workbench/settings/schema';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { type UseEditorShellInput, useEditorShell } from '@openheaders/ui/shared/editor-shell';
import EditorHeader from '@openheaders/ui/workbench/components/shell/EditorHeader';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { App } from 'antd';
import type { FC, ReactElement } from 'react';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';

export interface TinyEditorProps {
  /** The sync kind the editor's draft is of. */
  kind: string;
  /** The thing's id, `null` while it does not exist yet. */
  entityId: string | null;
  onSave: () => void;
  registerSaveRef?: UseEditorShellInput['registerSaveRef'];
}

const TinyEditor: FC<TinyEditorProps> = ({ kind, entityId, onSave, registerSaveRef }) => {
  const shell = useEditorShell({ entityType: kind, entityId, isDirty: true, onSave, registerSaveRef });
  return (
    <div data-testid="tiny-editor" style={{ display: 'flex', flexDirection: 'column' }}>
      <EditorHeader title="Tiny editor" shell={shell.headerProps} />
      <div data-testid="tiny-editor-body" />
    </div>
  );
};

const identity = resolveWorkbenchIdentity();

/** The tiny editor as a tab of a workbench that shows `workspaceId` — `null` while it shows none. */
export function tinyEditorTab(props: TinyEditorProps, workspaceId: string | null): ReactElement {
  return (
    <App>
      <AwarenessIdentityProvider value={identity}>
        <EditingScopeWorkspaceProvider workspaceId={workspaceId}>
          <TinyEditor {...props} />
        </EditingScopeWorkspaceProvider>
      </AwarenessIdentityProvider>
    </App>
  );
}
