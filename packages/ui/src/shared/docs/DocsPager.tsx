/**
 * The foot of a page: a quiet link to the page before and one to the
 * page after, each saying that page's own title.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DocSection } from './registry';

interface DocsPagerProps {
  previous: DocSection | null;
  next: DocSection | null;
  onOpen: (docId: string) => void;
}

const DocsPager: React.FC<DocsPagerProps> = ({ previous, next, onOpen }) => {
  const t = useT();
  if (!previous && !next) return null;
  return (
    <div className="oh-docs-pager">
      {previous && (
        <button
          type="button"
          className="oh-docs-pager-link"
          aria-label={t('shared.docs.previousTooltip', { title: t(previous.titleKey) })}
          onClick={() => onOpen(previous.id)}
        >
          {'← '}
          {t(previous.titleKey)}
        </button>
      )}
      {next && (
        <button
          type="button"
          className="oh-docs-pager-link oh-docs-pager-link--next"
          aria-label={t('shared.docs.nextTooltip', { title: t(next.titleKey) })}
          onClick={() => onOpen(next.id)}
        >
          {t(next.titleKey)}
          {' →'}
        </button>
      )}
    </div>
  );
};

export default DocsPager;
