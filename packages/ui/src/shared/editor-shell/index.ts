/**
 * Editor-shell — universal editor wiring layer.
 *
 * See the editor-shell design (v4) and the editor-shell spike notes
 * for the bug-class motivation + measurement actuals. Every workbench
 * editor (Environment, Rule, Request, Vault, Variables, Template,
 * LiveVariable, LiveWorkflow) routes its wiring through `useEditorShell`;
 * the AST lint test (`tests/unit/editor-shell/editor-shell-lint.test.ts`)
 * pins both the `<EditorHeader>` and `<EntityScopeProvider>` mounts.
 */

export { useEditorShell, type UseEditorShellInput, type UseEditorShellOutput, type EditorShellFieldProps } from './use-editor-shell';
export { usePageShell, type UsePageShellInput, type UsePageShellOutput } from './use-page-shell';
export { useReprime, type UseReprimeInput, type UseReprimeOutput } from './use-reprime';
export { handDraft, handedItemOf, type HandedDraftOutcome } from './handed-draft-bus';
export { editorHoldsDraftOf } from './handed-draft-kinds';
export type {
  EditorLifecycleStatus,
  EditorShellHeaderWiring,
  EditorShellScopeWiring,
  EditorHeaderContentProps,
} from './types';
export { LifecyclePill } from './LifecyclePill';
export type { LifecyclePillProps } from './LifecyclePill';
