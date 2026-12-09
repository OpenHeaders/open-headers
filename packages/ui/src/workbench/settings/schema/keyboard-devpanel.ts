/**
 * Keyboard/devpanel — the DevTools panel's own chord: reload the page it
 * inspects.
 *
 * The panel has no shortcut registry; its root reads the chord from here
 * at event time (`panel/components/reload-page-shortcut.ts`), so a rebind
 * in Settings → Keymap is live without a reload. The panel's chords are a
 * conflict scope of their own, shared only with the cross-surface
 * bindings (see `components/keymap/keymap-conflicts.ts`).
 *
 * The default is Shift with R, beside Debug mode's Shift with D: no
 * browser or system reserves it (`keymap-reserved.ts`), and the browser's
 * own reload chord stays the browser's. An empty string unbinds it; the
 * toolbar's button still reloads.
 */

import * as v from 'valibot';
import { registerSetting } from '../registry';
import { presetAware } from './keyboard-presets';

const chordSchema = v.pipe(
  v.string(),
  v.regex(/^$|^(?:(?:mod|shift|alt|ctrl)\+)*[^\s+]+$/i, 'Must be a chord like "mod+k" or empty'),
);

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'keyboard.devpanel.reloadPage': string;
  }
}

registerSetting({
  key: 'keyboard.devpanel.reloadPage',
  type: 'keybinding',
  default: 'shift+r',
  getDefault: presetAware('keyboard.devpanel.reloadPage', 'shift+r'),
  schema: chordSchema,
  labelKey: 'workbench.settings.def.keyboard.devpanel.reloadPage.label',
  descriptionKey: 'workbench.settings.def.keyboard.devpanel.reloadPage.description',
  category: 'keyboard',
  subcategory: 'devpanel',
  tags: ['reload', 'refresh', 'page', 'devtools', 'inspect'],
  scope: 'user',
});
