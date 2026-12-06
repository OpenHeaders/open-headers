/**
 * The DevTools panel's Docs window: the same areas the workbench lists
 * on a host that draws the filter box — its own, and Filter Syntax last
 * — with the same line under a part a word finds.
 */

import type React from 'react';
import DocsPanel from '@openheaders/ui/shared/docs/DocsPanel';
import { DOC_AREAS_WITH_FILTER_SYNTAX } from '@openheaders/ui/workbench/components/docs/registry';
import { docAnchorSummaryKey } from '@openheaders/ui/workbench/components/shared/doc-anchor-info';

interface PanelDocsWindowProps {
  onClose: () => void;
}

const PanelDocsWindow: React.FC<PanelDocsWindowProps> = ({ onClose }) => (
  <DocsPanel areas={DOC_AREAS_WITH_FILTER_SYNTAX} partSummaryKey={docAnchorSummaryKey} onClose={onClose} />
);

export default PanelDocsWindow;
