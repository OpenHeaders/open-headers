/**
 * Keyboard/popup category — user-rebindable shortcuts for the popup UI.
 *
 * The popup and the workspace share a single settings store (see
 * `utils/settings-bootstrap.ts`), so these keys live alongside the
 * workspace keyboard settings in the same `keyboard` settings category.
 * The popup's bindings (`popup/shortcuts/popup-keymap-bindings.ts`) read
 * chords from here at event-time, so rebinding in Settings → Keyboard takes
 * effect in the popup without a reload.
 *
 * Single-key chord values (`w`, `a`, `1`) are the norm here; the popup
 * shortcut set is designed for fast one-handed use. An empty string
 * unbinds the action entirely.
 */

import type { MessageKey } from '@openheaders/i18n';
import * as v from 'valibot';
import { registerSetting } from '../registry';

const chordSchema = v.pipe(
  v.string(),
  v.regex(/^$|^(?:(?:mod|shift|alt|ctrl)\+)*[^\s+]+$/i, 'Must be a chord like "mod+k" or empty'),
);

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'keyboard.popup.toggleShortcutsHelp': string;
    'keyboard.popup.addRule': string;
    'keyboard.popup.toggleRulesPause': string;
    'keyboard.popup.cycleTheme': string;
    'keyboard.popup.toggleCompactMode': string;
    'keyboard.popup.openWorkspace': string;
    'keyboard.popup.openInterceptor': string;
    'keyboard.popup.openApiRequests': string;
    'keyboard.popup.openSettings': string;
    'keyboard.popup.toggleSurface': string;
    'keyboard.popup.openTourGuide': string;
  }
}

interface PopupKeySpec {
  key:
    | 'keyboard.popup.toggleShortcutsHelp'
    | 'keyboard.popup.addRule'
    | 'keyboard.popup.toggleRulesPause'
    | 'keyboard.popup.cycleTheme'
    | 'keyboard.popup.toggleCompactMode'
    | 'keyboard.popup.openWorkspace'
    | 'keyboard.popup.openInterceptor'
    | 'keyboard.popup.openApiRequests'
    | 'keyboard.popup.openSettings'
    | 'keyboard.popup.toggleSurface'
    | 'keyboard.popup.openTourGuide';
  default: string;
  labelKey: MessageKey;
  descriptionKey: MessageKey;
  tags: string[];
  subcategory: 'popup-general' | 'popup-navigation';
}

const POPUP_KEYS: readonly PopupKeySpec[] = [
  {
    key: 'keyboard.popup.toggleShortcutsHelp',
    // Stored as `shift+?` because `?` is produced by Shift+/ on every
    // common layout — `buildChordsFromEvent` prepends the active shift
    // modifier to the chord, so a bare `?` default never matches a
    // real keypress.
    default: 'shift+?',
    labelKey: 'workbench.settings.def.keyboard.popup.toggleShortcutsHelp.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.toggleShortcutsHelp.description',
    tags: ['popup', 'help', 'cheatsheet'],
    subcategory: 'popup-general',
  },
  {
    key: 'keyboard.popup.addRule',
    default: 'a',
    labelKey: 'workbench.settings.def.keyboard.popup.addRule.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.addRule.description',
    tags: ['popup', 'new', 'create'],
    subcategory: 'popup-general',
  },
  {
    key: 'keyboard.popup.toggleRulesPause',
    default: 'shift+p',
    labelKey: 'workbench.settings.def.keyboard.popup.toggleRulesPause.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.toggleRulesPause.description',
    tags: ['popup', 'pause', 'global'],
    subcategory: 'popup-general',
  },
  {
    key: 'keyboard.popup.cycleTheme',
    default: 't',
    labelKey: 'workbench.settings.def.keyboard.popup.cycleTheme.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.cycleTheme.description',
    tags: ['popup', 'theme'],
    subcategory: 'popup-general',
  },
  {
    key: 'keyboard.popup.toggleCompactMode',
    default: 'm',
    labelKey: 'workbench.settings.def.keyboard.popup.toggleCompactMode.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.toggleCompactMode.description',
    tags: ['popup', 'density'],
    subcategory: 'popup-general',
  },
  {
    key: 'keyboard.popup.openWorkspace',
    default: 'w',
    labelKey: 'workbench.settings.def.keyboard.popup.openWorkspace.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.openWorkspace.description',
    tags: ['popup', 'workspace'],
    subcategory: 'popup-navigation',
  },
  {
    key: 'keyboard.popup.openInterceptor',
    default: '1',
    labelKey: 'workbench.settings.def.keyboard.popup.openInterceptor.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.openInterceptor.description',
    tags: ['popup', 'interceptor', 'rules'],
    subcategory: 'popup-navigation',
  },
  {
    key: 'keyboard.popup.openApiRequests',
    default: '2',
    labelKey: 'workbench.settings.def.keyboard.popup.openApiRequests.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.openApiRequests.description',
    tags: ['popup', 'requests', 'api'],
    subcategory: 'popup-navigation',
  },
  {
    key: 'keyboard.popup.openSettings',
    default: 'mod+,',
    labelKey: 'workbench.settings.def.keyboard.popup.openSettings.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.openSettings.description',
    tags: ['popup', 'settings', 'preferences'],
    subcategory: 'popup-general',
  },
  {
    key: 'keyboard.popup.toggleSurface',
    default: 'shift+l',
    labelKey: 'workbench.settings.def.keyboard.popup.toggleSurface.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.toggleSurface.description',
    tags: ['popup', 'surface', 'sidepanel', 'layout'],
    subcategory: 'popup-general',
  },
  {
    key: 'keyboard.popup.openTourGuide',
    // Shift-modified so bare `t` stays free for the cycle-theme binding.
    default: 'shift+t',
    labelKey: 'workbench.settings.def.keyboard.popup.openTourGuide.label',
    descriptionKey: 'workbench.settings.def.keyboard.popup.openTourGuide.description',
    tags: ['popup', 'tour', 'onboarding', 'help'],
    subcategory: 'popup-general',
  },
];

for (const spec of POPUP_KEYS) {
  registerSetting({
    key: spec.key,
    type: 'keybinding',
    default: spec.default,
    schema: chordSchema,
    labelKey: spec.labelKey,
    descriptionKey: spec.descriptionKey,
    category: 'keyboard',
    subcategory: spec.subcategory,
    tags: spec.tags,
    scope: 'user',
  });
}
