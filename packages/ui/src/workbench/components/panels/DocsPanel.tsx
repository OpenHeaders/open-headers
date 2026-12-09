/**
 * Workbench DocsPanel — thin wrapper that passes the workbench's own
 * pages to the shared `DocsPanel` component: the `DOC_AREAS` registry,
 * with the area this host adds to it (`hostDocAreas`), and the line
 * the rule editor's `(i)` says about a part of a page.
 *
 * The shared implementation lives at
 * `@openheaders/ui/shared/docs/DocsPanel` and is registry-agnostic;
 * each surface (workbench, devtools panel) supplies its own areas.
 */

import type React from 'react';
import { useMemo } from 'react';
import SharedDocsPanel from '@openheaders/ui/shared/docs/DocsPanel';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { hostDocAreas } from '../docs/registry';
import { docAnchorSummaryKey } from '../shared/doc-anchor-info';

interface DocsPanelProps {
  /** Title-bar `(i)` popover copy. */
  info: InfoPopoverContent;
  onClose: () => void;
}

const DocsPanel: React.FC<DocsPanelProps> = ({ info, onClose }) => {
  const areas = useMemo(() => hostDocAreas(), []);
  return <SharedDocsPanel areas={areas} partSummaryKey={docAnchorSummaryKey} info={info} onClose={onClose} />;
};

export default DocsPanel;
