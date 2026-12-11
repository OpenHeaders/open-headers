/**
 * The component theme of a size step: what the tab bar, the radios, the
 * pickers and the buttons inside the editor are drawn at. Pure — the
 * step, the app's UI scale and the app's algorithm in, the config out.
 *
 * The algorithm is the app's own with no density step: a step's text is
 * the size of what the editor stands beside, whatever the app's density.
 */

import type { ThemeConfig } from 'antd';
import type { EditorSizes } from './steps';

export function buildEditorTheme(
  sizes: EditorSizes,
  uiScale: number,
  algorithm: NonNullable<ThemeConfig['algorithm']>,
): ThemeConfig | null {
  if (sizes.theme === null) return null;
  const { text, tabPadding, tabGap, radio, radioDot } = sizes.theme;
  return {
    algorithm,
    token: { fontSize: Math.round(text * uiScale), controlHeightSM: sizes.control },
    components: {
      Tabs: { horizontalItemPaddingSM: `${tabPadding}px 0`, horizontalItemGutter: tabGap },
      Radio: { radioSize: radio, dotSize: radioDot },
    },
  };
}
