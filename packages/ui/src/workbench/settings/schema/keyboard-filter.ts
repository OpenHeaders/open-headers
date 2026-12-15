/**
 * Keyboard/filter — the chords of a filter box's three match toggles
 * (the devtools panel's filters, the Traffic Monitor's, the tabs they
 * open).
 *
 * They are field-scoped: the focused filter box declares them on the
 * page's keymap as its own, read from here at event time, so a rebind
 * in Settings → Keymap is live without a reload, and a press in the box
 * is offered to them ahead of the workbench's and the popup's own
 * bindings — the three are their own conflict scope (see
 * `components/keymap/keymap-conflicts.ts`).
 *
 * The defaults are the Alt cluster on every host and platform: no
 * browser or system reserves Alt with C, W or R (`keymap-reserved.ts`).
 * An empty string unbinds a toggle's chord; its button still flips it.
 */

import type { MessageKey } from '@openheaders/i18n';
import * as v from 'valibot';
import { registerSetting } from '../registry';
import { presetAware } from './keyboard-presets';

const chordSchema = v.pipe(
  v.string(),
  v.regex(/^$|^(?:(?:mod|shift|alt|ctrl)\+)*[^\s+]+$/i, 'Must be a chord like "mod+k" or empty'),
);

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'keyboard.filter.matchCase': string;
    'keyboard.filter.wholeWord': string;
    'keyboard.filter.regex': string;
  }
}

interface FilterKeySpec {
  key: 'keyboard.filter.matchCase' | 'keyboard.filter.wholeWord' | 'keyboard.filter.regex';
  default: string;
  labelKey: MessageKey;
  descriptionKey: MessageKey;
  tags: string[];
}

const FILTER_KEYS: readonly FilterKeySpec[] = [
  {
    key: 'keyboard.filter.matchCase',
    default: 'alt+c',
    labelKey: 'workbench.settings.def.keyboard.filter.matchCase.label',
    descriptionKey: 'workbench.settings.def.keyboard.filter.matchCase.description',
    tags: ['filter', 'search', 'case'],
  },
  {
    key: 'keyboard.filter.wholeWord',
    default: 'alt+w',
    labelKey: 'workbench.settings.def.keyboard.filter.wholeWord.label',
    descriptionKey: 'workbench.settings.def.keyboard.filter.wholeWord.description',
    tags: ['filter', 'search', 'word'],
  },
  {
    key: 'keyboard.filter.regex',
    default: 'alt+r',
    labelKey: 'workbench.settings.def.keyboard.filter.regex.label',
    descriptionKey: 'workbench.settings.def.keyboard.filter.regex.description',
    tags: ['filter', 'search', 'regex', 'pattern'],
  },
];

for (const spec of FILTER_KEYS) {
  registerSetting({
    key: spec.key,
    type: 'keybinding',
    default: spec.default,
    getDefault: presetAware(spec.key, spec.default),
    schema: chordSchema,
    labelKey: spec.labelKey,
    descriptionKey: spec.descriptionKey,
    category: 'keyboard',
    subcategory: 'filter-box',
    tags: spec.tags,
    scope: 'user',
  });
}
