/**
 * EditorSizesProvider — a host draws the request editor at a size step.
 * One mount sets both halves of the editor's sizes: the component theme
 * of what is inside (text, small controls, the tab bar) and the table
 * the grid, the fields and the address bar read (`useEditorSizes`).
 *
 * A surface that mounts none draws at the regular step.
 */

import { useTheme } from '@openheaders/ui/context/ThemeContext';
import { ConfigProvider } from 'antd';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { buildEditorTheme } from './editor-theme';
import { EDITOR_SIZE_STEPS, type EditorSizeStep, type EditorSizes } from './steps';

const EditorSizesContext = createContext<EditorSizes>(EDITOR_SIZE_STEPS.regular);

interface EditorSizesProviderProps {
  step: Exclude<EditorSizeStep, 'regular'>;
  children: ReactNode;
}

export function EditorSizesProvider({ step, children }: EditorSizesProviderProps): ReactNode {
  const { uiScale, baseAlgorithm } = useTheme();
  const sizes = EDITOR_SIZE_STEPS[step];
  const theme = useMemo(() => buildEditorTheme(sizes, uiScale, baseAlgorithm), [sizes, uiScale, baseAlgorithm]);
  return (
    <EditorSizesContext.Provider value={sizes}>
      <ConfigProvider componentSize="small" theme={theme ?? undefined}>
        {children}
      </ConfigProvider>
    </EditorSizesContext.Provider>
  );
}

/** The sizes the editor around this component is drawn at. */
export function useEditorSizes(): EditorSizes {
  return useContext(EditorSizesContext);
}
