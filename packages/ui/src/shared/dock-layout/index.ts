export { ALL_DOCK_SLOTS, BAR_LABELED_MAX, BAR_LABELED_MIN, dockRegion, railWidths, regionDocks } from './constants';
export { DockBodyStack } from './DockBodyStack';
export { default as DockSlotIcon } from './DockSlotIcon';
export type { DockTabStripProps } from './DockTabStrip';
export { default as DockTabStrip } from './DockTabStrip';
export { default as DropZoneOverlay } from './DropZoneOverlay';
export type { DragData, EditorTabDragData, ToolWindowDragData } from './drag-data';
export { asDragData } from './drag-data';
export type { DropZoneRectsInput } from './drop-zone-rects';
export { computeDropZoneRects } from './drop-zone-rects';
export type { DockMoveToMenuInput } from './dock-move-to-menu';
export { buildDockMoveToItems } from './dock-move-to-menu';
export { makeEditorTabCollisionDetection } from './editor-tab-collision';
export type { FocusStore } from './focus-store';
export { createFocusStore } from './focus-store';
export type { LayoutMenuIconKind } from './LayoutMenuIcon';
export { default as LayoutMenuIcon } from './LayoutMenuIcon';
export type { PanelHeaderProps } from './PanelHeader';
export { default as PanelHeader } from './PanelHeader';
export type { PanelOptionsButtonProps } from './PanelOptionsButton';
export { default as PanelOptionsButton } from './PanelOptionsButton';
export type { CreatePanelHeaderWiringInput, PanelHeaderWiring } from './panel-header-wiring';
export { createPanelHeaderWiring } from './panel-header-wiring';
export { default as RegionToggle } from './RegionToggle';
export type { SashProps, SashSession } from './Sash';
export { default as Sash } from './Sash';
export type { ShellLayoutProps } from './ShellLayout';
export { default as ShellLayout } from './ShellLayout';
export { default as SidebarLayoutIcon } from './SidebarLayoutIcon';
export type { ShellEventBus, ShellEventBusHandle } from './shell-event-bus';
export {
  createShellEventBus,
  ShellEventBusContext,
  useShellClickCapture,
  useShellFocusIn,
  useShellFocusOut,
  useShellKeyDown,
} from './shell-event-bus';
export {
  DOCK_LABEL_KEYS,
  dockSlotLabelKey,
  resolveToolWindowLabel,
  resolveToolWindowTooltip,
} from './tool-window-copy';
export { clampTrack, PANE_WEIGHT_VARS, SHELL_TRACK_VARS, trackValue } from './track-model';
export type {
  BottomPanelAlignment,
  BottomPanelSplit,
  DockSlot,
  DockState,
  DropZoneRect,
  FocusRegion,
  ShellSurface,
  SidebarLayoutVariant,
  ToolLayoutState,
  ToolRegion,
  ToolWindowDef,
} from './types';
export type { DockLayoutApi, UseDockLayoutOptions } from './use-dock-layout';
export { makeDefaultDocks, normalizeDockLayout, useDockLayout } from './use-dock-layout';
export type { FocusRegionApi, UseFocusRegionOptions } from './use-focus-region';
export { useFocusRegion } from './use-focus-region';
