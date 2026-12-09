/**
 * Workbench settings — the setting-definition corpus for the keyboard
 * category (keymap actions and their descriptions). Chord notation
 * (⌘K, Alt+C, …) rides raw inside keyed values; localized key names
 * are Phase I.
 */

import type { Catalog } from '../../types';

export const workbenchSettingsDefsKeyboard = {
  // ── Keyboard category defs ─────────────────────────────────────────
  'workbench.settings.def.keyboard.toggleDebugMode.label': 'Toggle Debug Mode',
  'workbench.settings.def.keyboard.toggleDebugMode.description':
    'Turn debug mode on or off from any surface. Fires only when no text field is focused.',
  'workbench.settings.def.keyboard.toggleDebugMode.capabilityUnavailableHint':
    'Debug mode is available in Chrome and Edge.',
  'workbench.settings.def.keyboard.commandPalette.label': 'Open Command Palette',
  'workbench.settings.def.keyboard.commandPalette.description': 'Show the command palette overlay.',
  'workbench.settings.def.keyboard.openSettings.label': 'Open Settings',
  'workbench.settings.def.keyboard.openSettings.description': 'Open the settings modal.',
  'workbench.settings.def.keyboard.toggleLeftSidebar.label': 'Toggle Left Sidebar',
  'workbench.settings.def.keyboard.toggleLeftSidebar.description': 'Show or hide the left sidebar.',
  'workbench.settings.def.keyboard.toggleRightSidebar.label': 'Toggle Right Sidebar',
  'workbench.settings.def.keyboard.toggleRightSidebar.description': 'Show or hide the right sidebar.',
  'workbench.settings.def.keyboard.toggleBottomPanel.label': 'Toggle Bottom Panel',
  'workbench.settings.def.keyboard.toggleBottomPanel.description': 'Show or hide the bottom panel.',
  'workbench.settings.def.keyboard.toggleActivityFeed.label': 'Toggle Activity Feed',
  'workbench.settings.def.keyboard.toggleActivityFeed.description': 'Show or hide the Activity Feed panel.',
  'workbench.settings.def.keyboard.newRule.label': 'Create Item',
  'workbench.settings.def.keyboard.newRule.description': 'Open the create menu for rules and API requests.',
  'workbench.settings.def.keyboard.newTab.label': 'New Tab',
  'workbench.settings.def.keyboard.newTab.description': 'Open a new draft API request tab.',
  'workbench.settings.def.keyboard.import.label': 'Import',
  'workbench.settings.def.keyboard.import.description': 'Open the import hub for curl, HAR, and workspace files.',
  'workbench.settings.def.keyboard.save.label': 'Save',
  'workbench.settings.def.keyboard.save.description': 'Save the active editor tab.',
  'workbench.settings.def.keyboard.closeTab.label': 'Close Tab',
  'workbench.settings.def.keyboard.closeTab.description': 'Close the focused editor tab.',
  'workbench.settings.def.keyboard.previousTab.label': 'Previous Tab',
  'workbench.settings.def.keyboard.previousTab.description': 'Focus the previous editor tab.',
  'workbench.settings.def.keyboard.nextTab.label': 'Next Tab',
  'workbench.settings.def.keyboard.nextTab.description': 'Focus the next editor tab.',
  'workbench.settings.def.keyboard.tabSearch.label': 'Search Tabs',
  'workbench.settings.def.keyboard.tabSearch.description': 'Open a search overlay across all open tabs.',
  'workbench.settings.def.keyboard.focusSidebarFilter.label': 'Focus Active Section Filter',
  'workbench.settings.def.keyboard.focusSidebarFilter.description':
    "Move focus to the filter input of whichever sidebar section you're currently in.",
  'workbench.settings.def.keyboard.focusLeftSidebar.label': 'Focus Left Sidebar',
  'workbench.settings.def.keyboard.focusLeftSidebar.description': 'Move keyboard focus to the left sidebar.',
  'workbench.settings.def.keyboard.focusEditor.label': 'Focus Editor',
  'workbench.settings.def.keyboard.focusEditor.description': 'Move keyboard focus to the editor area.',
  'workbench.settings.def.keyboard.focusRightSidebar.label': 'Focus Right Sidebar',
  'workbench.settings.def.keyboard.focusRightSidebar.description': 'Move keyboard focus to the right sidebar.',
  'workbench.settings.def.keyboard.focusBottomPanel.label': 'Focus Bottom Panel',
  'workbench.settings.def.keyboard.focusBottomPanel.description': 'Move keyboard focus to the bottom panel tab row.',
  'workbench.settings.def.keyboard.terminalNewTab.label': 'New Terminal Tab',
  'workbench.settings.def.keyboard.terminalNewTab.description':
    'Start a fresh terminal tab while the Terminal panel is focused; elsewhere the chord keeps its usual ' +
    'New Tab action. Desktop app only.',
  'workbench.settings.def.keyboard.showShortcutHelp.label': 'Show Shortcut Help',
  'workbench.settings.def.keyboard.showShortcutHelp.description': 'Display the keyboard shortcut cheatsheet.',
  'workbench.settings.def.keyboard.find.label': 'Find in Editor',
  'workbench.settings.def.keyboard.find.description':
    'Open the find widget in the focused code editor. Only fires when the editor has focus — does not interfere with global shortcuts.',
  'workbench.settings.def.keyboard.replace.label': 'Replace in Editor',
  'workbench.settings.def.keyboard.replace.description':
    'Open the find-and-replace widget in the focused code editor. Only fires when the editor has focus — does not interfere with global shortcuts.',
  'workbench.settings.def.keyboard.formatCode.label': 'Format Code',
  'workbench.settings.def.keyboard.formatCode.description':
    'Format the focused code editor buffer. Only fires when the editor has focus — does not interfere with global shortcuts.',
  'workbench.settings.def.keyboard.preset.label': 'Preset',
  'workbench.settings.def.keyboard.preset.description':
    'The base set of shortcuts. Shortcuts you customize stay on top of the preset and survive switching it.',
  'workbench.settings.def.keyboard.preset.option.openheaders.label': 'OpenHeaders defaults',
  'workbench.settings.def.keyboard.preset.option.vscode.label': 'VS Code-style',

  // ── Keyboard popup defs ────────────────────────────────────────────
  'workbench.settings.def.keyboard.popup.toggleShortcutsHelp.label': 'Popup — Toggle Shortcuts Help',
  'workbench.settings.def.keyboard.popup.toggleShortcutsHelp.description':
    'Show or hide the popup keyboard-shortcut cheatsheet.',
  'workbench.settings.def.keyboard.popup.addRule.label': 'Popup — Add Rule',
  'workbench.settings.def.keyboard.popup.addRule.description': 'Create a new rule from the popup.',
  'workbench.settings.def.keyboard.popup.toggleRulesPause.label': 'Popup — Toggle Rules Pause (global)',
  'workbench.settings.def.keyboard.popup.toggleRulesPause.description':
    'Pause or resume every rule across every collection.',
  'workbench.settings.def.keyboard.popup.cycleTheme.label': 'Popup — Cycle Theme',
  'workbench.settings.def.keyboard.popup.cycleTheme.description': 'Rotate between light, dark, and auto themes.',
  'workbench.settings.def.keyboard.popup.toggleCompactMode.label': 'Popup — Toggle Compact Mode',
  'workbench.settings.def.keyboard.popup.toggleCompactMode.description':
    'Switch the popup between compact and comfortable density.',
  'workbench.settings.def.keyboard.popup.openWorkspace.label': 'Popup — Open Workspace',
  'workbench.settings.def.keyboard.popup.openWorkspace.description': 'Open the full workspace tab.',
  'workbench.settings.def.keyboard.popup.openInterceptor.label': 'Popup — Open Browser Interceptor',
  'workbench.settings.def.keyboard.popup.openInterceptor.description': 'Open Browser Interceptor in the workspace.',
  'workbench.settings.def.keyboard.popup.openApiRequests.label': 'Popup — Open API Requests',
  'workbench.settings.def.keyboard.popup.openApiRequests.description': 'Open API Requests in the workspace.',
  'workbench.settings.def.keyboard.popup.openSettings.label': 'Popup — Open Settings',
  'workbench.settings.def.keyboard.popup.openSettings.description':
    'Open the settings page in a new workspace tab. Matches the workspace binding.',
  'workbench.settings.def.keyboard.popup.toggleSurface.label': 'Popup — Toggle Surface (popup ↔ side panel)',
  'workbench.settings.def.keyboard.popup.toggleSurface.description':
    'Switch between popup and side panel layouts from the popup header.',
  'workbench.settings.def.keyboard.popup.openTourGuide.label': 'Popup — Open Tour Guide',
  'workbench.settings.def.keyboard.popup.openTourGuide.description': 'Replay the welcome tour from any popup tab.',
  'workbench.settings.def.keyboard.filter.matchCase.label': 'Match Case',
  'workbench.settings.def.keyboard.filter.matchCase.description':
    'Switches this match toggle on or off while a filter box has focus.',
  'workbench.settings.def.keyboard.filter.wholeWord.label': 'Match Whole Word',
  'workbench.settings.def.keyboard.filter.wholeWord.description':
    'Switches this match toggle on or off while a filter box has focus.',
  'workbench.settings.def.keyboard.filter.regex.label': 'Use Regular Expression',
  'workbench.settings.def.keyboard.filter.regex.description':
    'Switches this match toggle on or off while a filter box has focus.',
  'workbench.settings.def.keyboard.devpanel.reloadPage.label': 'Reload Page',
  'workbench.settings.def.keyboard.devpanel.reloadPage.description':
    'Reloads the page the DevTools panel inspects. Ignored while typing in a field.',
} as const satisfies Catalog;
