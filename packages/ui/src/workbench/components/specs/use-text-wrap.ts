/**
 * Whether a tab's text wraps — the global `editor.wordWrap` setting
 * until the tab's Editor menu toggles it, then the tab's own choice for
 * as long as the tab is open.
 */

import { useState } from 'react';
import { useSettingValue } from '../../settings/hooks';

export interface TextWrap {
  wrap: boolean;
  setWrap: (next: boolean) => void;
  /** What the editor is told: nothing while the tab follows the setting. */
  wordWrapOverride: 'on' | 'off' | undefined;
}

export function useTextWrap(): TextWrap {
  const globalWordWrap = useSettingValue('editor.wordWrap');
  const [override, setOverride] = useState<boolean | null>(null);
  return {
    wrap: override ?? globalWordWrap !== 'off',
    setWrap: setOverride,
    wordWrapOverride: override === null ? undefined : override ? 'on' : 'off',
  };
}
