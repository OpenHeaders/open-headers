/**
 * WorkbenchFilterSyntaxDocs — the workbench's way to its Filter Syntax
 * pages, for every filter box under it: the Traffic Monitor's, and those
 * of the request and storage tabs it opens in the editor area.
 *
 * Provided where this host's Docs window holds the pages; elsewhere the
 * boxes' `(i)` cards show no link.
 */

import type React from 'react';
import { useMemo } from 'react';
import { FILTER_BOX_DOC_ID } from '../../../panel/components/docs/registry';
import { FilterSyntaxDocsProvider } from '../../../panel/components/filter-syntax-docs';
import { useWorkbenchDocs } from '../../hooks/useWorkbenchDocs';
import { hostHasFilterSyntaxPages } from '../docs/registry';

const WorkbenchFilterSyntaxDocs: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { openDocs } = useWorkbenchDocs();
  const open = useMemo(
    () => (hostHasFilterSyntaxPages() ? () => openDocs(FILTER_BOX_DOC_ID) : null),
    [openDocs],
  );
  return <FilterSyntaxDocsProvider value={open}>{children}</FilterSyntaxDocsProvider>;
};

export default WorkbenchFilterSyntaxDocs;
