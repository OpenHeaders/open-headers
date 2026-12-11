/**
 * The Ant Design theme config for a resolved appearance — ONE
 * definition for every surface that paints the chrome: the theme
 * provider inside the app, and the root error fallback that mounts
 * above every provider and must still look like the app.
 *
 * Pure: the resolved variant and the appearance values in, the
 * `ConfigProvider` config out. Nothing here reads a store.
 */

import { type ThemeConfig, theme } from 'antd';
import { darkLinkAlgorithm } from './dark/link-tokens';
import type { ThemeVariant } from './types';

export interface AntThemeInput {
  variant: ThemeVariant;
  isDarkMode: boolean;
  isCompactMode: boolean;
  accentColor: string;
  uiScale: number;
  fontFamily: string;
}

/** The primary the variant paints with: its own pin, or the accent when it honours one. */
export function resolvePrimaryColor(variant: ThemeVariant, accentColor: string): string {
  return variant.honorsAccentColor ? accentColor : (variant.antdTokens.colorPrimary ?? accentColor);
}

/** The algorithms of an appearance: its mode, its density step when it has one, its dark links. */
export function resolveAntAlgorithm(
  input: Pick<AntThemeInput, 'variant' | 'isDarkMode' | 'isCompactMode' | 'accentColor'>,
): NonNullable<ThemeConfig['algorithm']> {
  const { variant, isDarkMode, isCompactMode, accentColor } = input;
  const algorithms: Array<typeof theme.darkAlgorithm> = [isDarkMode ? theme.darkAlgorithm : theme.defaultAlgorithm];
  if (isCompactMode) algorithms.push(theme.compactAlgorithm);
  // Dark links read in a pale tint of the primary — see link-tokens.
  if (isDarkMode) algorithms.push(darkLinkAlgorithm(resolvePrimaryColor(variant, accentColor)));
  return algorithms.length === 1 ? algorithms[0] : algorithms;
}

export function buildAntTheme(input: AntThemeInput): ThemeConfig {
  const { variant, accentColor, uiScale, fontFamily } = input;
  const primaryColor = resolvePrimaryColor(variant, accentColor);
  const algorithm = resolveAntAlgorithm(input);
  const token = {
    ...variant.antdTokens,
    // Accent color is user-controlled only on variants that opt in.
    // Tinted / high-contrast variants pin their own primary so the
    // palette stays internally consistent.
    ...(variant.honorsAccentColor ? { colorPrimary: accentColor } : {}),
    // UI scale rides on the seed `fontSize` token. AntD derives
    // controlHeight, paddings, line-heights, and icon sizes from
    // this value via its algorithm, so a single multiplier rescales
    // the entire chrome without per-component overrides. Editor
    // surfaces read `editor.fontSize` directly and are unaffected.
    fontSize: Math.round(14 * uiScale),
    // Chrome font from the appearance preset takes priority over
    // the variant's default fontFamily. Editor font is independent.
    fontFamily,
  };
  // Dialogs sit on the panels' own ground, not antd's elevated step:
  // the dark algorithm lifts popups one shade (`colorBgElevated`,
  // #1f1f1f over the #141414 cards), which reads grey against the
  // near-black workbench. The reference's dialogs share the panel
  // ground, so the modal surfaces take the derived container color.
  const derived = theme.getDesignToken({ algorithm, token });
  return {
    algorithm,
    token,
    components: {
      Modal: {
        contentBg: derived.colorBgContainer,
        headerBg: derived.colorBgContainer,
        footerBg: derived.colorBgContainer,
      },
      // Overlay menus (every menu in the app is a Dropdown — create
      // menus, `⋯` menus, context menus, submenus) render at the
      // sidebar trees' 12px density: stock antd menu rows read
      // oversized next to the compact rails. Row ≈ 26px.
      Dropdown: {
        fontSize: Math.round(12 * uiScale),
        paddingBlock: 3,
        controlPaddingHorizontal: 10,
      },
      // Segmented controls select in the accent: the stock thumb is a
      // barely-lifted fill that reads near-invisible on the dark
      // grounds and faint on the light ones. A wash of the accent
      // under the accent-colored label — the selected-tag look, not
      // a solid button.
      Segmented: {
        itemSelectedBg: `color-mix(in srgb, ${primaryColor} 18%, transparent)`,
        itemSelectedColor: primaryColor,
      },
    },
  };
}
