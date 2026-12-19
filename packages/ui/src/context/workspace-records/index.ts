/**
 * Workspace records — what a provider of a workbench surface reads the
 * shown workspace from: its stored lists as state
 * (`use-workspace-records.ts`) and the slot order of its containers
 * (`use-container-slots.ts`). Both hand back inputs; what is made from
 * them is made at the render that reads it.
 */

export { type ContainerMirror, useContainerSlots } from './use-container-slots';
export { type ListKeys, useWorkspaceRecords, type WorkspaceRecords } from './use-workspace-records';
