/**
 * OpenRulesFileContext — hands the shell's `openRulesFile` action (open
 * the workspace's rules file tab) to deep workbench components — the
 * strip under a spec's text, whose sentence names the rules file —
 * without threading a prop through every layer. Same shape as
 * {@link OpenVaultContext}.
 *
 * Mounted by the workbench shell. Consumers receive `null` when no
 * shell provides the action (other surfaces, tests) and should say the
 * sentence as plain text instead of drawing a press that opens nothing.
 */

import { createContext, useContext } from 'react';
import type React from 'react';

export type OpenRulesFile = () => void;

const OpenRulesFileContext = createContext<OpenRulesFile | null>(null);

export const OpenRulesFileProvider: React.FC<{
  openRulesFile: OpenRulesFile;
  children: React.ReactNode;
}> = ({ openRulesFile, children }) => (
  <OpenRulesFileContext.Provider value={openRulesFile}>{children}</OpenRulesFileContext.Provider>
);

export function useOpenRulesFile(): OpenRulesFile | null {
  return useContext(OpenRulesFileContext);
}
