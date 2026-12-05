/**
 * WorkbenchFilterSyntaxDocs — the workbench's way to its Filter Syntax
 * page, for every filter box under it: the Traffic Monitor's, and those
 * of the request and storage tabs it opens in the editor area.
 *
 * Provided where this host's Docs window holds the page; elsewhere the
 * boxes' `(i)` cards show no link.
 */

import type React from 'react';
import { useMemo } from 'react';
import { FILTER_SYNTAX_SECTION_ID } from '../../../panel/components/docs/registry';
import { FilterSyntaxDocsProvider } from '../../../panel/components/filter-syntax-docs';
import { useInspectorNav } from '../../hooks/useInspectorNav';
import { hostHasFilterSyntaxPage } from '../docs/registry';

const WorkbenchFilterSyntaxDocs: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { openDocs } = useInspectorNav();
  const open = useMemo(
    () => (hostHasFilterSyntaxPage() ? () => openDocs(FILTER_SYNTAX_SECTION_ID) : null),
    [openDocs],
  );
  return <FilterSyntaxDocsProvider value={open}>{children}</FilterSyntaxDocsProvider>;
};

export default WorkbenchFilterSyntaxDocs;
