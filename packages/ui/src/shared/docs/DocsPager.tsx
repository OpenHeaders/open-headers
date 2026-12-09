/**
 * The foot of a page: Previous and Next as the onboarding tour draws
 * its own pair — a small button, the arrow key that does the same
 * beside its word — each naming its page on hover.
 */

import { Button } from 'antd';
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
  const previousName = previous && t('shared.docs.previousPage', { title: t(previous.titleKey) });
  const nextName = next && t('shared.docs.nextPage', { title: t(next.titleKey) });
  return (
    <div className="oh-docs-pager">
      {previous && previousName && (
        <Button size="small" title={previousName} aria-label={previousName} onClick={() => onOpen(previous.id)}>
          <span className="oh-docs-pager-label">
            <span className="oh-docs-pager-key">{'←'}</span>
            <span>{t('shared.docs.previous')}</span>
          </span>
        </Button>
      )}
      {next && nextName && (
        <Button
          type="primary"
          size="small"
          className="oh-docs-pager-next"
          title={nextName}
          aria-label={nextName}
          onClick={() => onOpen(next.id)}
        >
          <span className="oh-docs-pager-label">
            <span>{t('shared.docs.next')}</span>
            <span className="oh-docs-pager-key">{'→'}</span>
          </span>
        </Button>
      )}
    </div>
  );
};

export default DocsPager;
