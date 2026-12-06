/**
 * The Docs window's one row: Back, drawn only while there is somewhere
 * to go, and the search box, always there.
 */

import { ArrowLeftOutlined, SearchOutlined } from '@ant-design/icons';
import type { InputRef } from 'antd';
import { Button, Input } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

interface DocsBarProps {
  term: string;
  onTerm: (term: string) => void;
  canGoBack: boolean;
  onBack: () => void;
  boxRef: React.Ref<InputRef>;
}

const DocsBar: React.FC<DocsBarProps> = ({ term, onTerm, canGoBack, onBack, boxRef }) => {
  const t = useT();
  return (
    <div className="oh-docs-bar">
      {canGoBack && (
        <Button
          size="small"
          type="text"
          icon={<ArrowLeftOutlined />}
          onClick={onBack}
          aria-label={t('shared.docs.back')}
        />
      )}
      <Input
        ref={boxRef}
        className="oh-docs-search"
        size="small"
        allowClear
        prefix={<SearchOutlined />}
        placeholder={t('shared.docs.searchPlaceholder')}
        aria-label={t('shared.docs.searchPlaceholder')}
        value={term}
        onChange={(e) => onTerm(e.target.value)}
      />
    </div>
  );
};

export default DocsBar;
