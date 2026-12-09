/**
 * DocInfo — data-driven `(i)` for a docs id. The row/field-level
 * counterpart to `SectionInfo`: instead of authoring popover content
 * at each call site, content resolves from the doc id itself —
 * sub-anchors (header operations, condition types, …) from
 * `DOC_ANCHOR_INFO`, top-level sections from the docs registry's own
 * title + summary. The kicker names the owning docs section — or, for
 * a section, what the Docs window files it under — and the "More
 * information" header link jumps straight to the id.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { docFilingKeys } from '@openheaders/ui/shared/docs/registry';
import { WORKBENCH_DOCS, type WorkbenchDocId } from '../docs/registry';
import { DOC_ANCHOR_INFO } from './doc-anchor-info';
import SectionInfo from './SectionInfo';

export interface DocInfoProps {
  /** Docs id — a sub-anchor (`override`, `qp-add`, `url-regex`) or a
   *  top-level section id (`execution`). */
  docId: WorkbenchDocId;
}

const DocInfo: React.FC<DocInfoProps> = ({ docId }) => {
  const t = useT();
  const target = WORKBENCH_DOCS.find(docId);
  if (target === null) return null;
  const anchor = DOC_ANCHOR_INFO[docId];
  const content = anchor
    ? {
        kicker: t(target.section.titleKey),
        title: t(anchor.titleKey),
        summary: t(anchor.summaryKey),
      }
    : {
        kicker: docFilingKeys(target)
          .map((key) => t(key))
          .join(' · '),
        title: t(target.section.titleKey),
        summary: t(target.section.summaryKey),
      };
  return <SectionInfo content={content} docId={docId} />;
};

export default DocInfo;
