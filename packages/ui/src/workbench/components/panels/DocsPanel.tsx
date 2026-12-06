/**
 * Workbench DocsPanel — thin wrapper that passes the workbench's own
 * pages to the shared `DocsPanel` component: the `DOC_GROUPS` registry,
 * with the pages this host adds to it (`hostDocGroups`), and the line
 * the rule editor's `(i)` says about a part of a page.
 *
 * The shared implementation lives at
 * `@openheaders/ui/shared/docs/DocsPanel` and is registry-agnostic;
 * each surface (workbench, devtools panel) supplies its own groups.
 */

import type React from 'react';
import { useMemo } from 'react';
import SharedDocsPanel from '@openheaders/ui/shared/docs/DocsPanel';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { hostDocGroups } from '../docs/registry';
import { docAnchorSummaryKey } from '../shared/doc-anchor-info';

interface DocsPanelProps {
  /** Title-bar `(i)` popover copy. */
  info: InfoPopoverContent;
  onClose: () => void;
}

const DocsPanel: React.FC<DocsPanelProps> = ({ info, onClose }) => {
  const groups = useMemo(() => hostDocGroups(), []);
  return <SharedDocsPanel groups={groups} partSummaryKey={docAnchorSummaryKey} info={info} onClose={onClose} />;
};

export default DocsPanel;
