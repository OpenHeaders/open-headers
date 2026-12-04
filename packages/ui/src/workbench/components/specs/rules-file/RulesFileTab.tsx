/**
 * RulesFileTab — the workspace's rules file as a tab: the text its
 * OpenAPI and AsyncAPI specs are checked against, on every host.
 *
 * The tab is one a window and outlives a switch of workspace, while its
 * text is one workspace's: its body is keyed by the workspace shown, so
 * what was typed for one workspace's rules file never reaches another's.
 */

import type React from 'react';
import RulesFileTabBody, { type RulesFileTabBodyProps } from './RulesFileTabBody';

const RulesFileTab: React.FC<RulesFileTabBodyProps> = ({ workspaceId, onDirtyChange, registerSaveRef }) => (
  <RulesFileTabBody
    key={workspaceId}
    workspaceId={workspaceId}
    onDirtyChange={onDirtyChange}
    registerSaveRef={registerSaveRef}
  />
);

export default RulesFileTab;
