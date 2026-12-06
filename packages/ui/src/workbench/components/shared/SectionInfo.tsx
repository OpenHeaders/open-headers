/**
 * SectionInfo — the standard `(i)` for rule-editor section titles
 * (Templates, Actions, Conditions). Same InfoTrigger glyph + popover
 * model the DevTools column headers use, so info affordances read
 * identically across surfaces; the workbench wiring adds a "More
 * information" link pinned to the popover header's top-right that
 * jumps to the docs panel section for the topic.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type InfoPopoverContent, InfoTrigger } from '@openheaders/ui/shared/info-popover';
import { useWorkbenchDocs } from '../../hooks/useWorkbenchDocs';
import type { WorkbenchDocId } from '../docs/registry';

export interface SectionInfoProps {
  content: InfoPopoverContent;
  /** Docs panel section id for the "More information" header link.
   *  A function defers resolution to click time — for sections whose
   *  docs target depends on live form state (e.g. inject css vs
   *  script). Omit for topics that have no docs section yet — no link
   *  shows. */
  docId?: WorkbenchDocId | (() => WorkbenchDocId);
  /** Passed through to the InfoTrigger — e.g. `vp-scope-reveal` for
   *  hover-revealed triggers in the Scope panel. */
  className?: string;
  ariaLabel?: string;
}

const SectionInfo: React.FC<SectionInfoProps> = ({ content, docId, className, ariaLabel }) => {
  const t = useT();
  const { openDocs } = useWorkbenchDocs();
  return (
    <InfoTrigger
      className={className}
      ariaLabel={ariaLabel}
      content={
        docId
          ? {
              ...content,
              headerLink: {
                label: t('workbench.editors.sectionInfo.moreInformation'),
                onClick: () => openDocs(typeof docId === 'function' ? docId() : docId),
              },
            }
          : content
      }
    />
  );
};

export default SectionInfo;
